import { render, screen } from '@testing-library/react';

import { Markdown } from './Markdown';

describe('마크다운 보기', () => {
  test('개요와 메모를 쓴 모양대로 읽도록 제목과 목록을 그린다', () => {
    // When
    render(<Markdown source={'# 배경\n\n- 읽은 책이 흩어져 있음\n- 다시 고를 때 기억이 안 남'} />);

    // Then
    expect(screen.getByRole('heading', { level: 1, name: '배경' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  test('보기 화면에서 할 일 상태가 실수로 바뀌지 않도록 체크리스트 네모는 누를 수 없다', () => {
    // When
    render(<Markdown source="- [ ] 서평 양식 정하기" />);

    // Then
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });

  test('보던 화면을 잃지 않도록 링크는 새 탭으로 열고 여는 쪽 정보를 넘기지 않는다', () => {
    // When
    render(<Markdown source="[블로그](https://example.com)" />);

    // Then
    const link = screen.getByRole('link', { name: '블로그' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('쓴 글이 화면을 바꾸지 못하도록 HTML 태그는 그리지 않고 글자 그대로 보여 준다', () => {
    // When
    const { container } = render(<Markdown source="<b>굵게</b> 글자" />);

    // Then
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText('<b>굵게</b> 글자')).toBeInTheDocument();
  });

  test('외부 그림을 불러오지 않도록 그림은 대체 글자로만 보여 준다', () => {
    // When
    const { container } = render(<Markdown source="![책 표지](https://example.com/a.png)" />);

    // Then
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('책 표지')).toBeInTheDocument();
  });

  test('제목 크기가 세 단계를 넘지 않도록 #### 이하 제목도 ### 모양으로 그린다', () => {
    // When
    render(<Markdown source={'### 중간 제목\n\n#### 작은 제목'} />);

    // Then: 문서 구조는 h4로 두고 모양만 ###과 같음
    const small = screen.getByRole('heading', { name: '작은 제목' });
    const medium = screen.getByRole('heading', { name: '중간 제목' });
    expect(small.className).toBe(medium.className);
  });

  test('칸이 붙어 읽히지 않도록 표의 칸마다 간격과 구분선을 둔다', () => {
    // Given
    const source = '| 책 | 별점 |\n| --- | --- |\n| 데미안 | 4 |';

    // When
    render(<Markdown source={source} />);

    // Then: 머리 칸과 본문 칸 모두 같은 간격과 아래 선을 가짐
    const header = screen.getByRole('columnheader', { name: '책' });
    const cell = screen.getByRole('cell', { name: '데미안' });
    expect(header).toHaveClass('px-2', 'border-b');
    expect(cell).toHaveClass('px-2', 'border-b');
  });

  test('넓은 표가 화면 밖으로 넘치지 않도록 표는 가로로 스크롤되는 상자에 담는다', () => {
    // Given
    const source = '| 책 | 별점 |\n| --- | --- |\n| 데미안 | 4 |';

    // When
    render(<Markdown source={source} />);

    // Then
    expect(screen.getByRole('table').parentElement).toHaveClass('overflow-x-auto');
  });
});
