document.addEventListener('DOMContentLoaded', async () => {
  const loader = document.getElementById('officeLoader');
  const contentEl = document.getElementById('officeContent');
  const errorEl = document.getElementById('officeErrorState');
  const logoEl = document.getElementById('officeCompanyLogo');
  const companyTitleEl = document.getElementById('officeCompanyTitle');
  const subtitleEl = document.getElementById('officeSubtitle');
  const hqContainer = document.getElementById('hqCardContainer');
  const branchesSection = document.getElementById('branchesSectionBlock');
  const branchesContainer = document.getElementById('branchesListContainer');
  const branchCountLabel = document.getElementById('branchCountLabel');
  const toast = document.getElementById('officeToast');

  try {
    const res = await fetch('/api/offices');
    if (!res.ok) throw new Error('Failed to load office locations');
    const data = await res.json();
    const offices = data.offices;
    if (!offices) throw new Error('Missing office data');

    if (offices.companyLogoUrl) {
      logoEl.src = offices.companyLogoUrl;
    }
    logoEl.onerror = () => { logoEl.src = '/assets/isdd-logo-light.png'; };

    const companyName = offices.companyName || 'ISDD';
    const subtitle = offices.subtitle || 'Headquarters & Branch Offices';
    companyTitleEl.textContent = companyName;
    subtitleEl.textContent = subtitle;
    document.title = `${companyName} - ${subtitle}`;

    hqContainer.innerHTML = renderLocationCard(offices.headquarters, { isHq: true, index: 0 });

    const branches = Array.isArray(offices.branches) ? offices.branches : [];
    if (branches.length === 0) {
      branchesSection.style.display = 'none';
    } else {
      branchesSection.style.display = 'block';
      branchCountLabel.textContent = `${branches.length} Branch${branches.length === 1 ? '' : 'es'}`;
      branchesContainer.innerHTML = branches
        .map((branch, idx) => renderLocationCard(branch, { isHq: false, index: idx + 1 }))
        .join('');
    }

    document.querySelectorAll('.btn-copy-address').forEach(btn => {
      btn.addEventListener('click', () => {
        copyText(btn.dataset.address || '');
      });
    });

    loader.style.display = 'none';
    contentEl.style.display = 'block';
  } catch (err) {
    console.error('Office page load error:', err);
    loader.style.display = 'none';
    contentEl.style.display = 'none';
    errorEl.style.display = 'flex';
  }

  function renderLocationCard(loc, { isHq, index }) {
    const item = loc || {};
    const name = item.name || (isHq ? 'Corporate Headquarters' : `Branch Office ${index}`);
    const address = item.address || 'Address not provided';
    const mapHref = buildMapsUrl(item.mapUrl, address);

    const metaRows = [];
    if (item.phone) {
      metaRows.push(`
        <a href="tel:${escapeHtml(item.phone.replace(/\s+/g, ''))}" class="office-meta-chip">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          <span>${escapeHtml(item.phone)}</span>
        </a>
      `);
    }
    if (item.email) {
      const emails = String(item.email)
        .split(/[,;\n]+/)
        .map(e => e.trim())
        .filter(Boolean);
      emails.forEach(emailAddr => {
        metaRows.push(`
          <a href="mailto:${escapeHtml(emailAddr)}" class="office-meta-chip">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            <span>${escapeHtml(emailAddr)}</span>
          </a>
        `);
      });
    }
    if (item.hours) {
      metaRows.push(`
        <div class="office-meta-chip office-meta-static">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span>${escapeHtml(item.hours)}</span>
        </div>
      `);
    }

    const addressLinesHtml = escapeHtml(address).replace(/\n/g, '<br>');
    const copyPayload = `${name}\n${address}${item.phone ? '\nPhone: ' + item.phone : ''}`;

    return `
      <article class="office-location-card ${isHq ? 'is-hq' : ''}">
        <div class="office-card-top">
          <div class="office-card-icon ${isHq ? 'hq-icon' : ''}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              ${isHq
                ? '<path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/><path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/><path d="M9 18v.01"/>'
                : '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'}
            </svg>
          </div>
          <div class="office-card-heading">
            ${!isHq ? `<span class="office-branch-number">Branch ${String(index).padStart(2, '0')}</span>` : ''}
            <h2 class="office-card-name">${escapeHtml(name)}</h2>
          </div>
        </div>

        <div class="office-address-box">${addressLinesHtml}</div>

        ${metaRows.length > 0 ? `<div class="office-meta-list">${metaRows.join('')}</div>` : ''}

        <div class="office-card-actions">
          <a href="${escapeHtml(mapHref)}" target="_blank" rel="noopener noreferrer" class="btn-office-action btn-office-map">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
            Open in Maps
          </a>
          <button type="button" class="btn-office-action btn-copy-address" data-address="${escapeHtml(copyPayload)}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Copy Address
          </button>
        </div>
      </article>
    `;
  }

  function buildMapsUrl(customUrl, address) {
    const trimmed = (customUrl || '').trim();
    if (trimmed && (trimmed.startsWith('http://') || trimmed.startsWith('https://'))) {
      return trimmed;
    }
    const query = (address || '').replace(/\n/g, ', ').trim();
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  async function copyText(text) {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast('Address copied to clipboard!');
    } catch (e) {
      showToast('Could not copy address.');
    }
  }

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
});
