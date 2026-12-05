import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';

// 이탈 확인을 걸 때 넘기는 값
interface UseLeaveGuardParams {
  isDirty: boolean;
}

// 확인 창에 그대로 넘길 값
interface LeaveDialogProps {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}

// 이탈 확인이 돌려주는 값
interface LeaveGuard {
  dialogProps: LeaveDialogProps;
  allowNextNavigation: () => void;
}

/**
 * 고친 내용이 있는 동안 다른 화면으로 가는 것을 막는다.
 *
 * - 앱 안 이동(링크, 뒤로 가기)은 React Router가 막고, 화면이 놓은 확인 창으로 묻는다
 * - 새로고침과 탭 닫기는 브라우저의 기본 확인 창으로 묻는다
 * - 같은 주소 안에서 바뀌는 것(같은 경로, 같은 쿼리)은 막지 않는다
 * - data router(createBrowserRouter) 안에서만 쓸 수 있다
 *
 * @param params.isDirty 처음 값과 달라진 내용이 있는지
 * @returns 확인 창에 넘길 값과, 다음 이동 한 번을 허락하는 함수
 */
export function useLeaveGuard({ isDirty }: UseLeaveGuardParams): LeaveGuard {
  // 저장 성공처럼 묻지 않고 보내야 하는 이동이 남았는지
  const isNextAllowedRef = useRef(false);

  // 막힌 이동의 상태와, 그 이동을 보내는 proceed, 취소하는 reset을 가짐
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    // 허락받은 이동은 한 번만 통과시킴
    if (isNextAllowedRef.current) {
      isNextAllowedRef.current = false;
      return false;
    }

    const isSamePlace =
      currentLocation.pathname === nextLocation.pathname &&
      currentLocation.search === nextLocation.search;
    return isDirty && !isSamePlace;
  });

  // 바로 다음 이동 한 번은 묻지 않고 보내게 함
  const allowNextNavigation = () => {
    isNextAllowedRef.current = true;
  };

  // 막힌 이동이 있을 때 창을 열고, 남기와 떠나기를 막힌 이동에 이음
  const dialogProps: LeaveDialogProps = {
    open: blocker.state === 'blocked',
    onStay: () => blocker.reset?.(),
    onLeave: () => blocker.proceed?.(),
  };

  // 새로고침과 탭 닫기는 브라우저 창으로 물음
  useEffect(() => {
    if (!isDirty) return;

    // 브라우저가 떠나기 전 확인 창을 띄우게 함
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  return { dialogProps, allowNextNavigation };
}
