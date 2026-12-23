// jsdom lacks the Popover API that shared/components/popover relies on.
if (typeof HTMLElement !== 'undefined' && !('showPopover' in HTMLElement.prototype)) {
  const nativeMatches = Element.prototype.matches
  Element.prototype.matches = function matches(selector: string) {
    if (selector === ':popover-open') return this.hasAttribute('data-test-popover-open')
    return nativeMatches.call(this, selector)
  }
  HTMLElement.prototype.showPopover = function showPopover() {
    this.setAttribute('data-test-popover-open', '')
  }
  HTMLElement.prototype.hidePopover = function hidePopover() {
    this.removeAttribute('data-test-popover-open')
  }
}
