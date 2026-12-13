chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL("index.html");
  if (chrome.runtime.getContexts) {
    const [tab] = await chrome.runtime.getContexts({contextTypes:["TAB"], documentUrls:[url]});
    if (tab) {
      await chrome.tabs.update(tab.tabId, {active: true});
      await chrome.windows.update(tab.windowId, {focused: true});
      return;
    }
  }
  await chrome.tabs.create({url});
});
