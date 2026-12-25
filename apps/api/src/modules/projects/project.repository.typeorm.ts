import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';

import { isUniqueViolation } from '@/database/utils/is-unique-violation';
import { runExclusive } from '@/database/utils/run-exclusive';
import { DomainError } from '@/errors/domain-error';

import { ProjectEntity } from './project.entity';
import { toProjectModel } from './project.mapper';
import type { CreateProjectCommand, Project, UpdateProjectCommand } from './project.model';
import { ProjectRepository } from './project.repository';
import { pickProjectColor } from './project.rules';

/**
 * sqlite에 프로젝트를 읽고 쓰는 repository 구현체다.
 *
 * - 읽기와 쓰기 모두 runExclusive로 같은 연결의 다른 작업이 끝난 뒤에 실행한다
 */
@Injectable()
export class TypeOrmProjectRepository extends ProjectRepository {
  constructor(
    @InjectRepository(ProjectEntity) private readonly repository: Repository<ProjectEntity>,
  ) {
    super();
  }

  async findAll(): Promise<Project[]> {
    const entities = await this.run(() =>
      this.repository.find({ order: { createdAt: 'ASC', id: 'ASC' } }),
    );
    return entities.map(toProjectModel);
  }

  async findById(id: number): Promise<Project | null> {
    const entity = await this.run(() => this.repository.findOneBy({ id }));
    return entity && toProjectModel(entity);
  }

  async findByName(name: string): Promise<Project | null> {
    const entity = await this.run(() => this.repository.findOneBy({ name }));
    return entity && toProjectModel(entity);
  }

  async create(input: CreateProjectCommand): Promise<Project> {
    // 색은 지금 목록을 읽은 같은 작업 안에서 골라, 함께 들어온 추가와 같은 색을 받지 않음
    const createProject = async (): Promise<Project> => {
      const projects = await this.repository.find();
      const entity = this.repository.create({
        name: input.name,
        color: pickProjectColor(projects.map(toProjectModel)),
        createdAt: new Date().toISOString(),
      });
      await this.saveOrThrowNameTaken(entity);
      return toProjectModel(entity);
    };

    return this.run(createProject);
  }

  async update(id: number, changes: UpdateProjectCommand): Promise<Project | null> {
    const updateProject = async (): Promise<Project | null> => {
      const entity = await this.repository.findOneBy({ id });
      if (!entity) return null;

      if (changes.name !== undefined) entity.name = changes.name;
      if (changes.color !== undefined) entity.color = changes.color;

      await this.saveOrThrowNameTaken(entity);
      return toProjectModel(entity);
    };

    return this.run(updateProject);
  }

  // 작업을 같은 연결의 작업 줄 끝에 이어 붙임
  private run<T>(work: () => Promise<T>): Promise<T> {
    return runExclusive({ dataSource: this.repository.manager.dataSource, work });
  }

  private async saveOrThrowNameTaken(entity: ProjectEntity): Promise<void> {
    try {
      await this.repository.save(entity);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new DomainError('PROJECT_NAME_TAKEN');
      }
      throw error;
    }
  }
}
