import { dailyMemoSchema } from '@lokibench/shared/contracts';
import { DAILY_MEMO_MAX_LENGTH } from '@lokibench/shared/domain';
import { useMutation, useMutationState } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';

import { dailyMemoMutations } from '@/entities/daily-memo/api/mutation-options';
import { Button } from '@/shared/ui/Button';

// 치다 멈춘 뒤 저장할 때까지 기다리는 시간
const MEMO_SAVE_DELAY_MS = 500;

interface MemoFieldProps {
  // 메모의 날짜 (YYYY-MM-DD)
  date: string;
  // 서버에 저장돼 있는 글
  savedText: string;
  onTextChange: (text: string) => void;
}

/**
 * 그날 메모 입력칸. 저장 버튼 없이 치는 대로 저장한다.
 *
 * - 치다 멈추면 잠시 뒤 저장하고, 입력칸에서 나갈 때는 기다리지 않고 바로 저장한다
 * - 기다리던 저장은 입력칸이 화면에서 사라져도 취소하지 않는다 (날짜나 화면을 옮겨도 마지막 글이 저장됨)
 * - 날짜마다 새로 만들어 써야 한다 (key에 날짜). 사라진 뒤의 저장이 치던 날짜로 가야 하기 때문
 * - 저장 중이거나 저장에 실패한 글이 있으면 서버의 글 대신 그 글을 보인다. 그래서 날짜를 옮겼다 돌아와도 친 글이 남는다
 * - 저장에 실패하면 입력칸 아래에 안내와 [다시 시도]를 보인다
 *
 * @param props.date 메모의 날짜
 * @param props.savedText 서버에 저장돼 있는 글
 * @param props.onTextChange 친 글을 화면에 알리는 함수
 */
export function MemoField({ date, savedText, onTextChange }: MemoFieldProps) {
  const errorId = useId();
  const { mutate: saveMemo } = useMutation(dailyMemoMutations.save());
  // 이 날짜로 보낸 저장 기록 (보낸 순서). 입력칸이 다시 만들어져도 남아 있음
  const saves = useMutationState({
    filters: {
      mutationKey: dailyMemoMutations.saveKey(),
      // 저장에 넘긴 값은 타입이 남지 않아서 날짜와 글의 모양으로 읽음
      predicate: (mutation) =>
        dailyMemoSchema.safeParse(mutation.state.variables).data?.date === date,
    },
    select: (mutation) => ({
      status: mutation.state.status,
      text: dailyMemoSchema.safeParse(mutation.state.variables).data?.text ?? '',
    }),
  });
  const lastSave = saves.at(-1);
  const isSaveFailed = lastSave?.status === 'error';
  const unsavedText =
    lastSave !== undefined && lastSave.status !== 'success' ? lastSave.text : null;

  // 손대기 전에는 저장되지 않은 글이나 서버의 글을 그대로 따라감
  const [typedText, setTypedText] = useState<string | null>(null);
  const text = typedText ?? unsavedText ?? savedText;

  // 서버가 받았거나 받는 중인 글 (실패한 글은 다시 보내야 하므로 넣지 않음)
  const sentTextRef = useRef(lastSave?.status === 'pending' ? lastSave.text : savedText);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // 기다리던 저장을 취소하고, 서버가 받은 글과 다르면 바로 보냄
  const saveNow = (textToSave: string) => {
    clearTimeout(timerRef.current);
    const previousText = sentTextRef.current;
    if (textToSave === previousText) return;

    sentTextRef.current = textToSave;
    saveMemo(
      { date, text: textToSave },
      {
        // 실패한 글은 받지 못한 글이므로, 같은 글도 다시 보낼 수 있게 되돌림
        onError: () => {
          if (sentTextRef.current === textToSave) sentTextRef.current = previousText;
        },
      },
    );
  };

  const changeText = (nextText: string) => {
    setTypedText(nextText);
    onTextChange(nextText);

    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => saveNow(nextText), MEMO_SAVE_DELAY_MS);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <textarea
        aria-label="메모"
        aria-describedby={isSaveFailed ? errorId : undefined}
        value={text}
        maxLength={DAILY_MEMO_MAX_LENGTH}
        placeholder="오늘 한 줄"
        onChange={(event) => changeText(event.target.value)}
        onBlur={(event) => saveNow(event.target.value)}
        className="border-border bg-canvas text-fg placeholder:text-faint focus-visible:border-sky focus-visible:ring-ring rounded-control-md text-control-md field-sizing-content min-h-15 w-full resize-none border px-2.5 py-2 leading-[1.75] transition-colors outline-none focus-visible:ring-3"
      />
      {isSaveFailed && (
        <div
          id={errorId}
          role="alert"
          className="text-coral text-control-sm flex items-center gap-2.5"
        >
          메모를 저장하지 못했습니다
          <Button
            size="sm"
            onClick={() => saveNow(text)}
          >
            다시 시도
          </Button>
        </div>
      )}
    </div>
  );
}
