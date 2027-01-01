import { useEffect, useRef, useState } from "react";

/**
 * Posts `body` shortly after it stops changing and keeps the last good answer
 * on screen meanwhile. Older requests are cancelled, so answers never arrive
 * out of order.
 *
 * `sent` is the body that `data` answers. Use it, not the live inputs, when
 * drawing results, because the inputs may be half-typed.
 */
export default function useLive(url, body) {
  const json = JSON.stringify(body);
  const [state, setState] = useState({
    data: null,
    sent: null,
    error: "",
    pending: true,
  });
  const first = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    setState((current) => ({ ...current, pending: true }));
    const timer = setTimeout(
      async () => {
        first.current = false;
        try {
          const response = await fetch(url, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: json,
            signal: controller.signal,
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error);
          setState({
            data: payload,
            sent: JSON.parse(json),
            error: "",
            pending: false,
          });
        } catch (error) {
          if (controller.signal.aborted) return;
          const message =
            error instanceof TypeError || error instanceof SyntaxError
              ? "Can't reach the planning engine. Check that the server is still running."
              : error.message;
          setState((current) => ({
            ...current,
            error: message,
            pending: false,
          }));
        }
      },
      first.current ? 0 : 160,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, json]);

  return state;
}
