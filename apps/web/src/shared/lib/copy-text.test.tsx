import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';

import { Toaster } from '@/shared/ui/toast/Toaster';

import { copyText } from './copy-text';

describe('클립보드 복사', () => {
  beforeEach(() => {
    userEvent.setup();
    render(<Toaster />);
  });

  afterEach(() => {
    toast.dismiss();
  });

  test('붙여 넣을 수 있도록 글을 클립보드에 넣고 복사했다고 알린다', async () => {
    // When
    await copyText('## 10/19 ~ 10/25 주간\n');

    // Then
    expect(await screen.findByText('클립보드에 복사했습니다')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe('## 10/19 ~ 10/25 주간\n');
  });

  test('복사되지 않은 것을 알 수 있도록 클립보드에 쓰지 못하면 실패를 알린다', async () => {
    // Given
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('거부됨'));

    // When
    await copyText('독서 기록');

    // Then
    expect(await screen.findByText('복사하지 못했습니다')).toBeInTheDocument();
    expect(screen.queryByText('클립보드에 복사했습니다')).not.toBeInTheDocument();
  });
});
