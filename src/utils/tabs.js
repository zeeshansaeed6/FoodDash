// Buttons for a row of tabs. `tabs` maps an id to its label.
export const tabsHtml = (tabs, activeTab, className) => Object.entries(tabs).map(([id, label]) => `
  <button class="tab ${className} ${id === activeTab ? 'active' : ''}" data-tab="${id}" ${id === activeTab ? 'aria-current="page"' : ''}>${label}</button>
`).join('');
