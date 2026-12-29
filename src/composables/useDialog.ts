import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface DialogStackEntry {
  handleKeydown: (event: KeyboardEvent) => void;
}

const dialogStack: DialogStackEntry[] = [];
let scrollLockCount = 0;
let previousBodyOverflow = '';
let previousBodyPaddingRight = '';

function lockBodyScroll() {
  if (scrollLockCount === 0) {
    previousBodyOverflow = document.body.style.overflow;
    previousBodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }
  scrollLockCount++;
}

function unlockBodyScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) {
    document.body.style.overflow = previousBodyOverflow;
    document.body.style.paddingRight = previousBodyPaddingRight;
  }
}

function getFocusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
    return el.getClientRects().length > 0;
  });
}

function isProgrammaticallyFocusable(el: HTMLElement): boolean {
  return el.matches(FOCUSABLE_SELECTOR) || el.hasAttribute('tabindex');
}

function resolveInitialFocus(root: HTMLElement): HTMLElement {
  const marked = root.matches('[data-autofocus]')
    ? root
    : root.querySelector<HTMLElement>('[data-autofocus]');

  if (marked) {
    if (isProgrammaticallyFocusable(marked)) return marked;
    const descendant = marked.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    if (descendant) return descendant;
  }

  return getFocusableElements(root)[0] ?? root;
}

export interface UseDialogOptions {
  /** Whether the dialog is currently open. */
  open: () => boolean;
  /** Ref to the element carrying role="dialog" (tabindex="-1"). */
  dialogRef: Ref<HTMLElement | null>;
  /** Called when Escape is pressed while this is the top-most dialog. */
  onClose: () => void;
}

/**
 * Accessible modal dialog behaviour:
 * - moves focus into the dialog when it opens (honours [data-autofocus])
 * - traps Tab / Shift+Tab inside the dialog
 * - closes on Escape (top-most dialog only)
 * - locks page scroll (reference-counted for stacked dialogs)
 * - restores focus to the trigger when it closes
 */
export function useDialog({ open, dialogRef, onClose }: UseDialogOptions) {
  let previousFocus: HTMLElement | null = null;
  let bodyLocked = false;
  let listening = false;
  let active = false;

  const instance: DialogStackEntry = {
    handleKeydown,
  };

  function isTopMost(): boolean {
    return dialogStack[dialogStack.length - 1] === instance;
  }

  function stopListening() {
    if (!listening) return;
    document.removeEventListener('keydown', handleKeydown, true);
    listening = false;
  }

  function release() {
    stopListening();
    if (active) {
      active = false;
      const index = dialogStack.indexOf(instance);
      if (index !== -1) dialogStack.splice(index, 1);
    }
    if (bodyLocked) {
      bodyLocked = false;
      unlockBodyScroll();
    }
  }

  function restoreFocus() {
    const target = previousFocus;
    previousFocus = null;
    if (target && target.isConnected) {
      target.focus({ preventScroll: true });
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!isTopMost()) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }

    if (event.key !== 'Tab') return;

    const root = dialogRef.value;
    if (!root) return;

    const focusable = getFocusableElements(root);
    if (focusable.length === 0) {
      event.preventDefault();
      root.focus({ preventScroll: true });
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = document.activeElement as HTMLElement | null;

    if (!current || current === root || !root.contains(current)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
      return;
    }

    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  async function activate() {
    if (active) return;
    active = true;

    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogStack.push(instance);
    document.addEventListener('keydown', handleKeydown, true);
    listening = true;
    if (!bodyLocked) {
      bodyLocked = true;
      lockBodyScroll();
    }

    await nextTick();
    if (!active) return;
    const root = dialogRef.value;
    if (root) {
      resolveInitialFocus(root).focus({ preventScroll: true });
    }
  }

  function deactivate(options: { restore: boolean }) {
    const wasActive = active;
    release();
    if (wasActive && options.restore) {
      restoreFocus();
    } else if (!options.restore) {
      previousFocus = null;
    }
  }

  watch(
    open,
    (isOpen) => {
      if (isOpen) {
        void activate();
      } else {
        deactivate({ restore: true });
      }
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    deactivate({ restore: false });
  });

  return {
    close: () => onClose(),
  };
}
