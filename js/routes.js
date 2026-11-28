const initialTab = window.location.hash.replace('#', '');
if (initialTab && document.getElementById(`tab-${initialTab}`)) {
  switchTab(initialTab);
}

window.addEventListener('hashchange', () => {
  const tabId = window.location.hash.replace('#', '');
  if (tabId && document.getElementById(`tab-${tabId}`)) {
    switchTab(tabId);
  }
});
