import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// 제목은 세 단계까지만 크기를 나눔 (#### 이하는 ###과 같은 모양)
const SMALL_HEADING_CLASS = 'mt-3 mb-1 text-[13px] font-semibold first:mt-0';

// 표의 머리 칸과 본문 칸이 함께 쓰는 간격과 아래 선
const TABLE_CELL_CLASS = 'border-border border-b px-2 py-1 text-left align-top';

// 마크다운 요소를 앱 모양으로 바꿔 그림
const MARKDOWN_COMPONENTS: Components = {
  h1: ({ node: _node, ...props }) => (
    <h1
      className="mt-4 mb-1.5 text-[16px] font-semibold first:mt-0"
      {...props}
    />
  ),
  h2: ({ node: _node, ...props }) => (
    <h2
      className="mt-3.5 mb-1 text-[14.5px] font-semibold first:mt-0"
      {...props}
    />
  ),
  h3: ({ node: _node, ...props }) => (
    <h3
      className={SMALL_HEADING_CLASS}
      {...props}
    />
  ),
  h4: ({ node: _node, ...props }) => (
    <h4
      className={SMALL_HEADING_CLASS}
      {...props}
    />
  ),
  h5: ({ node: _node, ...props }) => (
    <h5
      className={SMALL_HEADING_CLASS}
      {...props}
    />
  ),
  h6: ({ node: _node, ...props }) => (
    <h6
      className={SMALL_HEADING_CLASS}
      {...props}
    />
  ),
  p: ({ node: _node, ...props }) => (
    <p
      className="my-1.5 first:mt-0 last:mb-0"
      {...props}
    />
  ),
  ul: ({ node: _node, ...props }) => (
    <ul
      className="my-1.5 list-disc pl-4 first:mt-0 last:mb-0 [&.contains-task-list]:list-none [&.contains-task-list]:pl-0"
      {...props}
    />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol
      className="my-1.5 list-decimal pl-4 first:mt-0 last:mb-0"
      {...props}
    />
  ),
  a: ({ node: _node, ...props }) => (
    <a
      {...props}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sky underline underline-offset-2"
    />
  ),
  code: ({ node: _node, ...props }) => (
    <code
      className="bg-muted rounded px-1 py-0.5 font-mono text-[12px]"
      {...props}
    />
  ),
  pre: ({ node: _node, ...props }) => (
    <pre
      className="bg-canvas border-border rounded-control-md my-2 overflow-x-auto border p-3 [&>code]:bg-transparent [&>code]:p-0"
      {...props}
    />
  ),
  // 넓은 표는 상자 안에서 가로로 스크롤함
  table: ({ node: _node, ...props }) => (
    <div className="my-2 overflow-x-auto first:mt-0 last:mb-0">
      <table
        className="border-collapse"
        {...props}
      />
    </div>
  ),
  th: ({ node: _node, ...props }) => (
    <th
      className={`${TABLE_CELL_CLASS} font-semibold`}
      {...props}
    />
  ),
  td: ({ node: _node, ...props }) => (
    <td
      className={TABLE_CELL_CLASS}
      {...props}
    />
  ),
  // 외부 그림을 불러오지 않고 대체 글자만 보여 줌
  img: ({ alt }) => <span className="text-muted-fg">{alt}</span>,
  // 체크리스트 네모 (gfm이 disabled로 그려서 눌러도 바뀌지 않음)
  input: ({ node: _node, ...props }) => (
    <input
      {...props}
      className="mr-1.5 align-middle"
    />
  ),
};

interface MarkdownProps {
  source: string;
}

/**
 * 마일스톤의 개요와 메모 같은 마크다운 원문을 그린다.
 *
 * - 제목, 목록, 굵게, 기울임, 코드, 링크, 체크리스트, 표(gfm)를 그린다
 * - 쓴 글이 화면을 바꾸지 못하도록 HTML 태그는 그리지 않고 글자 그대로 보여 준다
 * - 외부 그림을 불러오지 않도록 그림은 대체 글자만 보여 준다
 * - 링크는 새 탭으로 열고 여는 쪽 정보를 넘기지 않는다
 *
 * @param props.source 마크다운 원문
 */
export function Markdown({ source }: MarkdownProps) {
  return (
    <div className="text-fg text-[13px] leading-[1.7] wrap-break-word">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={MARKDOWN_COMPONENTS}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
