const FOCUS_GAP = 6;
export const WORKSPACE_ERROR_CLASS = 'crm-workspace-error';

export function revealWorkspaceFocus(target: Element | null): void {
  if (!(target instanceof HTMLElement) || !target.closest('main.main-content')) return;
  const document = target.ownerDocument;
  const browser = document.defaultView;
  if (!browser) return;

  const header = document.querySelector('.topbar')?.getBoundingClientRect();
  const snackbar = document.querySelector('.' + WORKSPACE_ERROR_CLASS)?.getBoundingClientRect();
  const top = (header?.bottom ?? 0) + FOCUS_GAP;
  const bottom = (snackbar?.top ?? browser.innerHeight) - FOCUS_GAP;
  const bounds = target.getBoundingClientRect();
  const scrollRegion = target.parentElement?.closest<HTMLElement>('.scroll-region');
  if (scrollRegion) {
    const region = scrollRegion.getBoundingClientRect();
    const left = region.left + scrollRegion.clientLeft + FOCUS_GAP;
    const right = left + scrollRegion.clientWidth - 2 * FOCUS_GAP;
    // Native focus scrolling may leave a partly visible control clipped at the scrollport edge.
    if (bounds.left < left) {
      scrollRegion.scrollBy({ left: bounds.left - left, behavior: 'instant' });
    } else if (bounds.right > right && bounds.width < right - left) {
      scrollRegion.scrollBy({ left: bounds.right - right, behavior: 'instant' });
    }
  }

  if (bounds.top < top) {
    browser.scrollBy({ top: bounds.top - top, behavior: 'instant' });
  } else if (bounds.bottom > bottom && bounds.height < bottom - top) {
    browser.scrollBy({ top: bounds.bottom - bottom, behavior: 'instant' });
  }
}

export function reserveWorkspaceErrorSpace(snackbar: HTMLElement): () => void {
  const document = snackbar.ownerDocument;
  const workspace = document.querySelector<HTMLElement>('main.main-content');
  const browser = document.defaultView;
  if (!workspace || !browser) {
    return () => {
      // No space was reserved, so there is nothing to release.
    };
  }

  const update = () => {
    const space = browser.innerHeight - snackbar.getBoundingClientRect().top + FOCUS_GAP;
    workspace.style.setProperty('--crm-workspace-error-space', space + 'px');
    revealWorkspaceFocus(document.activeElement);
  };

  const observer = new ResizeObserver(update);
  observer.observe(snackbar);
  browser.addEventListener('resize', update);
  update();
  return () => {
    observer.disconnect();
    browser.removeEventListener('resize', update);
    workspace.style.removeProperty('--crm-workspace-error-space');
  };
}
