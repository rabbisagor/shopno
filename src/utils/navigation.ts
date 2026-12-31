import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

export function useSafeBack(fallback = '/') {
  const navigate = useNavigate();

  return useCallback(() => {
    const state = window.history.state as { idx?: number } | null;
    if (state && typeof state.idx === 'number' && state.idx > 0) {
      navigate(-1);
    } else {
      navigate(fallback, { replace: false });
    }
  }, [navigate, fallback]);
}
