"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/toast";

export interface ActionFeedbackState {
  status: "idle" | "success" | "error";
  message?: string;
}

export interface ActionFeedbackCallbacks<T extends ActionFeedbackState> {
  onSuccess?: (state: T) => void;
  onError?: (state: T) => void;
}

export function useActionFeedback<T extends ActionFeedbackState>(
  state: T,
  callbacks?: ActionFeedbackCallbacks<T>,
): void {
  const { showToast } = useToast();
  const lastHandledRef = useRef<T>(state);
  const callbacksRef = useRef(callbacks);

  useEffect(() => {
    callbacksRef.current = callbacks;
  });

  useEffect(() => {
    if (lastHandledRef.current === state) return;
    lastHandledRef.current = state;

    if (state.status === "success") {
      if (state.message) {
        showToast({ message: state.message, variant: "success" });
      }
      callbacksRef.current?.onSuccess?.(state);
    } else if (state.status === "error") {
      if (state.message) {
        showToast({ message: state.message, variant: "error" });
      }
      callbacksRef.current?.onError?.(state);
    }
  }, [state, showToast]);
}
