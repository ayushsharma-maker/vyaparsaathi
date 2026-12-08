import { startTransition, type FormEvent } from "react";

/**
 * Submit a form without React 19's automatic reset of uncontrolled fields,
 * so a validation error never wipes what the user typed.
 */
export function keepValues(fn: (fd: FormData) => unknown) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => {
      fn(fd);
    });
  };
}
