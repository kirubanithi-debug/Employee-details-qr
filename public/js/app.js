document.addEventListener('DOMContentLoaded', () => {
  const profileForm = document.getElementById('profileForm');
  const photoInput = document.getElementById('photoInput');
  const dropArea = document.getElementById('dropArea');
  const previewContainer = document.getElementById('previewContainer');
  const previewImg = document.getElementById('previewImg');
  const previewName = document.getElementById('previewName');
  const previewSize = document.getElementById('previewSize');
  const btnRemovePhoto = document.getElementById('btnRemovePhoto');

  const companyLogoInput = document.getElementById('companyLogoInput');
  const companyDropArea = document.getElementById('companyDropArea');
  const companyPreviewContainer = document.getElementById('companyPreviewContainer');
  const companyPreviewImg = document.getElementById('companyPreviewImg');
  const companyPreviewName = document.getElementById('companyPreviewName');
  const companyPreviewSize = document.getElementById('companyPreviewSize');
  const btnRemoveCompanyLogo = document.getElementById('btnRemoveCompanyLogo');

  const contentInput = document.getElementById('contentInput');
  const btnGenerate = document.getElementById('btnGenerate');

  const resultCard = document.getElementById('resultCard');
  const generatedUrlInput = document.getElementById('generatedUrlInput');
  const btnCopyLink = document.getElementById('btnCopyLink');
  const btnOpenLink = document.getElementById('btnOpenLink');
  const toast = document.getElementById('toast');

  // History & Modal Elements
  const historyList = document.getElementById('historyList');
  const historySearchInput = document.getElementById('historySearchInput');
  const historyCountBadge = document.getElementById('historyCountBadge');
  const btnRefreshHistory = document.getElementById('btnRefreshHistory');

  const qrModal = document.getElementById('qrModal');
  const modalQrId = document.getElementById('modalQrId');
  const modalQrUrl = document.getElementById('modalQrUrl');
  const qrCanvas = document.getElementById('qrCanvas');
  const btnCloseQrModal = document.getElementById('btnCloseQrModal');
  const btnDownloadQr = document.getElementById('btnDownloadQr');
  const btnCopyModalUrl = document.getElementById('btnCopyModalUrl');

  const editModal = document.getElementById('editModal');
  const editModalId = document.getElementById('editModalId');
  const editProfileIdInput = document.getElementById('editProfileIdInput');
  const editContentInput = document.getElementById('editContentInput');
  const editPhotoInput = document.getElementById('editPhotoInput');
  const editCompanyLogoInput = document.getElementById('editCompanyLogoInput');
  const editCurrentPhotoPreview = document.getElementById('editCurrentPhotoPreview');
  const editCurrentLogoPreview = document.getElementById('editCurrentLogoPreview');
  const btnCloseEditModal = document.getElementById('btnCloseEditModal');
  const btnCancelEdit = document.getElementById('btnCancelEdit');
  const editProfileForm = document.getElementById('editProfileForm');
  const btnSaveEdit = document.getElementById('btnSaveEdit');

  let selectedFile = null;
  let selectedCompanyLogoFile = null;
  let allProfiles = [];
  let currentQrData = { id: '', url: '' };
  let lastGeneratedId = '';

  // Domain Persistence & Sync (Employee + Office)
  const customDomainInput = document.getElementById('customDomainInput');
  const officeDomainInput = document.getElementById('officeDomainInput');
  const storageHealthBanner = document.getElementById('storageHealthBanner');

  const savedDomain = localStorage.getItem('customPublicDomain') || '';
  if (customDomainInput) customDomainInput.value = savedDomain;
  if (officeDomainInput) officeDomainInput.value = savedDomain;

  function syncDomainInputs(value) {
    localStorage.setItem('customPublicDomain', value);
    if (customDomainInput && customDomainInput.value !== value) customDomainInput.value = value;
    if (officeDomainInput && officeDomainInput.value !== value) officeDomainInput.value = value;
    if (lastGeneratedId && generatedUrlInput) {
      generatedUrlInput.value = getFullProfileUrl(lastGeneratedId);
    }
    renderHistory();
    renderOfficeQr();
  }

  if (customDomainInput) {
    customDomainInput.addEventListener('input', (e) => syncDomainInputs(e.target.value));
  }
  if (officeDomainInput) {
    officeDomainInput.addEventListener('input', (e) => syncDomainInputs(e.target.value));
  }

  // Workspace Tab Switching
  const tabBtnEmployees = document.getElementById('tabBtnEmployees');
  const tabBtnOffices = document.getElementById('tabBtnOffices');
  const employeesWorkspace = document.getElementById('employeesWorkspace');
  const officesWorkspace = document.getElementById('officesWorkspace');

  function switchTab(tabName) {
    const isOffices = tabName === 'offices';
    if (tabBtnEmployees) tabBtnEmployees.classList.toggle('active', !isOffices);
    if (tabBtnOffices) tabBtnOffices.classList.toggle('active', isOffices);
    if (employeesWorkspace) employeesWorkspace.classList.toggle('active', !isOffices);
    if (officesWorkspace) officesWorkspace.classList.toggle('active', isOffices);
    if (isOffices) renderOfficeQr();
  }

  if (tabBtnEmployees) tabBtnEmployees.addEventListener('click', () => switchTab('employees'));
  if (tabBtnOffices) tabBtnOffices.addEventListener('click', () => switchTab('offices'));
  if (window.location.hash === '#offices' || new URLSearchParams(window.location.search).get('tab') === 'offices') {
    switchTab('offices');
  }

  async function checkStorageHealth() {
    if (!storageHealthBanner) return;
    try {
      const res = await fetch('/api/network-info');
      const info = await res.json();
      const warnings = [];

      if (!info.supabaseActive && info.isVercel) {
        warnings.push('Supabase env vars (SUPABASE_URL, SUPABASE_KEY) are not set on Vercel — generated links will expire on cold starts.');
      } else if (info.supabaseActive && info.supabaseError) {
        warnings.push(`Supabase connection issue (${info.supabaseError}). Check if your Supabase project is paused or if supabase_schema.sql has been run.`);
      } else if (info.supabaseActive && !info.officesTableOk) {
        warnings.push('Office Locations table (office_locations) is missing in Supabase — run the updated supabase_schema.sql in Supabase SQL Editor.');
      }

      if (warnings.length > 0) {
        storageHealthBanner.innerHTML = `<strong>Storage Notice:</strong> ${escapeHtml(warnings.join(' '))}`;
        storageHealthBanner.style.display = 'block';
      } else {
        storageHealthBanner.style.display = 'none';
      }
    } catch (e) {}
  }

  // Drag and Drop Handling - Employee Photo
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    if (dropArea) dropArea.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  if (dropArea) {
    ['dragenter', 'dragover'].forEach(eventName => {
      dropArea.addEventListener(eventName, () => dropArea.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropArea.addEventListener(eventName, () => dropArea.classList.remove('dragover'), false);
    });

    dropArea.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files && files.length > 0) handleFile(files[0]);
    });
  }

  if (photoInput) {
    photoInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) handleFile(e.target.files[0]);
    });
  }

  function handleFile(file) {
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, etc.).');
      return;
    }
    selectedFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
      previewImg.src = e.target.result;
      previewName.textContent = file.name;
      previewSize.textContent = (file.size / 1024).toFixed(1) + ' KB';
      
      dropArea.style.display = 'none';
      previewContainer.classList.add('active');
    };
    reader.readAsDataURL(file);
  }

  if (btnRemovePhoto) {
    btnRemovePhoto.addEventListener('click', () => {
      selectedFile = null;
      photoInput.value = '';
      previewImg.src = '';
      previewContainer.classList.remove('active');
      dropArea.style.display = 'flex';
    });
  }

  // Drag and Drop Handling - Company Logo
  if (companyDropArea && companyLogoInput) {
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      companyDropArea.addEventListener(eventName, preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      companyDropArea.addEventListener(eventName, () => companyDropArea.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      companyDropArea.addEventListener(eventName, () => companyDropArea.classList.remove('dragover'), false);
    });

    companyDropArea.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files && files.length > 0) handleCompanyLogoFile(files[0]);
    });

    companyLogoInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) handleCompanyLogoFile(e.target.files[0]);
    });

    function handleCompanyLogoFile(file) {
      if (!file.type.startsWith('image/')) {
        showToast('Please select a valid image file for company logo.');
        return;
      }
      selectedCompanyLogoFile = file;

      const reader = new FileReader();
      reader.onload = (e) => {
        companyPreviewImg.src = e.target.result;
        companyPreviewName.textContent = file.name;
        companyPreviewSize.textContent = (file.size / 1024).toFixed(1) + ' KB';
        
        companyDropArea.style.display = 'none';
        companyPreviewContainer.classList.add('active');
      };
      reader.readAsDataURL(file);
    }

    if (btnRemoveCompanyLogo) {
      btnRemoveCompanyLogo.addEventListener('click', () => {
        selectedCompanyLogoFile = null;
        companyLogoInput.value = '';
        companyPreviewImg.src = '';
        companyPreviewContainer.classList.remove('active');
        companyDropArea.style.display = 'flex';
      });
    }
  }

  // Helper for generating absolute link
  function getFullProfileUrl(id) {
    const customDomain = document.getElementById('customDomainInput')?.value.trim();
    if (customDomain) {
      let cleanDomain = customDomain.replace(/\/+$/, '');
      if (!cleanDomain.startsWith('http://') && !cleanDomain.startsWith('https://')) {
        cleanDomain = 'https://' + cleanDomain;
      }
      return `${cleanDomain}/e/${id}`;
    }
    const currentHost = window.location.host;
    const protocol = window.location.protocol;
    return `${protocol}//${currentHost}/e/${id}`;
  }

  // Form Submit & Link Generation
  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const rawContent = contentInput.value;
      if (!rawContent.trim()) {
        showToast('Please enter employee information.');
        contentInput.focus();
        return;
      }

      btnGenerate.disabled = true;
      btnGenerate.innerHTML = `
        <div class="spinner" style="width: 18px; height: 18px; border-width: 2px;"></div>
        Generating Link...
      `;

      try {
        const formData = new FormData();
        formData.append('content', rawContent);
        if (selectedFile) formData.append('photo', selectedFile);
        if (selectedCompanyLogoFile) formData.append('companyLogo', selectedCompanyLogoFile);

        const response = await fetch('/api/profiles', {
          method: 'POST',
          body: formData
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Failed to generate profile link.');
        }

        lastGeneratedId = data.id;
        const fullUrl = getFullProfileUrl(data.id);
        generatedUrlInput.value = fullUrl;
        btnOpenLink.href = `/e/${data.id}`;

        resultCard.classList.add('active');
        resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        showToast(data.warning ? `Created locally: ${data.warning}` : 'Profile created successfully!');
        loadHistory(); // Refresh history list immediately

      } catch (err) {
        console.error(err);
        showToast(err.message || 'An error occurred. Please try again.');
      } finally {
        btnGenerate.disabled = false;
        btnGenerate.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
          </svg>
          Generate Link
        `;
      }
    });
  }

  // Copy Link Control
  if (btnCopyLink) {
    btnCopyLink.addEventListener('click', async () => {
      const url = generatedUrlInput.value;
      if (!url) return;
      copyToClipboard(url);
    });
  }

  // Load Profile History
  async function loadHistory() {
    if (!historyList) return;

    try {
      const res = await fetch('/api/profiles');
      const data = await res.json();
      allProfiles = data.profiles || [];
      renderHistory();
    } catch (err) {
      console.error('Failed to load history:', err);
      historyList.innerHTML = `<div class="empty-history-state"><p>Failed to load profile history.</p></div>`;
    }
  }

  function renderHistory() {
    if (!historyList) return;

    const searchTerm = (historySearchInput?.value || '').toLowerCase().trim();
    const filtered = allProfiles.filter(p => {
      if (!searchTerm) return true;
      return (
        p.id.toLowerCase().includes(searchTerm) ||
        (p.content || '').toLowerCase().includes(searchTerm)
      );
    });

    if (historyCountBadge) {
      historyCountBadge.textContent = `${filtered.length} Profile${filtered.length === 1 ? '' : 's'}`;
    }

    if (filtered.length === 0) {
      historyList.innerHTML = `
        <div class="empty-history-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
          </svg>
          <p>${searchTerm ? 'No matching profiles found.' : 'No profiles generated yet.'}</p>
        </div>
      `;
      return;
    }

    historyList.innerHTML = filtered.map(p => {
      const fullUrl = getFullProfileUrl(p.id);
      const firstLine = (p.content || '').split('\n').find(l => l.trim().length > 0) || 'Employee Profile';
      const createdDate = p.createdAt ? new Date(p.createdAt).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
      }) : 'Recently';

      return `
        <div class="history-item-card" data-id="${p.id}">
          <div class="history-avatar-group">
            <img class="history-avatar" src="${p.photoUrl || '/assets/default-avatar.svg'}" alt="Avatar" onerror="this.src='/assets/default-avatar.svg'">
            <img class="history-logo-badge" src="${p.companyLogoUrl || '/assets/isdd-logo-light.png'}" alt="Logo" onerror="this.src='/assets/isdd-logo-light.png'">
          </div>
          
          <div class="history-info">
            <div class="history-item-header">
              <span class="badge-id">${escapeHtml(p.id)}</span>
              <span class="history-time">${escapeHtml(createdDate)}</span>
            </div>
            <div class="history-preview-text" title="${escapeHtml(p.content)}">
              ${escapeHtml(firstLine)}
            </div>
          </div>

          <div class="history-actions">
            <a href="/e/${p.id}" target="_blank" class="btn-icon-action" title="View Profile">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
              View
            </a>
            <button type="button" class="btn-icon-action btn-copy-item" data-url="${fullUrl}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
              Copy
            </button>
            <button type="button" class="btn-icon-action btn-qr-item" data-id="${p.id}" data-url="${fullUrl}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              QR Code
            </button>
            <button type="button" class="btn-icon-action btn-icon-edit btn-edit-item" data-id="${p.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              Edit Live
            </button>
            <button type="button" class="btn-icon-action btn-icon-delete btn-delete-item" data-id="${p.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');

    // Attach Action Listeners
    historyList.querySelectorAll('.btn-copy-item').forEach(btn => {
      btn.addEventListener('click', () => copyToClipboard(btn.dataset.url));
    });

    historyList.querySelectorAll('.btn-qr-item').forEach(btn => {
      btn.addEventListener('click', () => openQrModal(btn.dataset.id, btn.dataset.url));
    });

    historyList.querySelectorAll('.btn-edit-item').forEach(btn => {
      btn.addEventListener('click', () => openEditModal(btn.dataset.id));
    });

    historyList.querySelectorAll('.btn-delete-item').forEach(btn => {
      btn.addEventListener('click', () => deleteProfile(btn.dataset.id));
    });
  }

  if (historySearchInput) {
    historySearchInput.addEventListener('input', renderHistory);
  }

  if (btnRefreshHistory) {
    btnRefreshHistory.addEventListener('click', () => {
      loadHistory();
      showToast('Profile history refreshed.');
    });
  }

  // QR Modal Functions
  function openQrModal(id, url) {
    currentQrData = { id, url };
    modalQrId.textContent = `ID: ${id}`;
    modalQrUrl.textContent = url;

    // Generate QR Code onto Canvas using QRCode library if available
    if (window.QRCode && window.QRCode.toCanvas) {
      window.QRCode.toCanvas(qrCanvas, url, {
        width: 220,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' }
      }, function (error) {
        if (error) console.error('QR generation error:', error);
      });
    } else {
      // Fallback Google Charts API image on Canvas
      const ctx = qrCanvas.getContext('2d');
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(url)}`;
      img.onload = () => {
        qrCanvas.width = 220;
        qrCanvas.height = 220;
        ctx.drawImage(img, 0, 0, 220, 220);
      };
    }

    qrModal.classList.add('active');
  }

  if (btnCloseQrModal) {
    btnCloseQrModal.addEventListener('click', () => qrModal.classList.remove('active'));
  }

  if (btnCopyModalUrl) {
    btnCopyModalUrl.addEventListener('click', () => copyToClipboard(currentQrData.url));
  }

  if (btnDownloadQr) {
    btnDownloadQr.addEventListener('click', () => {
      if (!qrCanvas) return;
      const imageURI = qrCanvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `QRCode-${currentQrData.id}.png`;
      link.href = imageURI;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Downloaded QRCode-${currentQrData.id}.png`);
    });
  }

  // Live Edit Modal Functions
  function openEditModal(id) {
    const profile = allProfiles.find(p => p.id === id);
    if (!profile) return;

    editModalId.textContent = `ID: ${id}`;
    editProfileIdInput.value = id;
    editContentInput.value = profile.content || '';
    editCurrentPhotoPreview.src = profile.photoUrl || '/assets/default-avatar.svg';
    editCurrentLogoPreview.src = profile.companyLogoUrl || '/assets/isdd-logo-light.png';
    editPhotoInput.value = '';
    editCompanyLogoInput.value = '';

    editModal.classList.add('active');
  }

  if (btnCloseEditModal) {
    btnCloseEditModal.addEventListener('click', () => editModal.classList.remove('active'));
  }
  if (btnCancelEdit) {
    btnCancelEdit.addEventListener('click', () => editModal.classList.remove('active'));
  }

  if (editProfileForm) {
    editProfileForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const id = editProfileIdInput.value;
      const content = editContentInput.value;

      if (!content.trim()) {
        showToast('Profile content cannot be empty.');
        return;
      }

      btnSaveEdit.disabled = true;
      btnSaveEdit.textContent = 'Saving Changes...';

      try {
        const formData = new FormData();
        formData.append('content', content);
        if (editPhotoInput.files && editPhotoInput.files[0]) {
          formData.append('photo', editPhotoInput.files[0]);
        }
        if (editCompanyLogoInput.files && editCompanyLogoInput.files[0]) {
          formData.append('companyLogo', editCompanyLogoInput.files[0]);
        }

        const res = await fetch(`/api/profiles/${id}`, {
          method: 'PUT',
          body: formData
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to update profile.');
        }

        showToast(data.warning ? `Updated locally: ${data.warning}` : `Profile ${id} updated live successfully!`);
        editModal.classList.remove('active');
        loadHistory();

      } catch (err) {
        console.error('Error updating profile:', err);
        showToast(err.message || 'Failed to update profile.');
      } finally {
        btnSaveEdit.disabled = false;
        btnSaveEdit.textContent = 'Save Live Changes';
      }
    });
  }

  // Delete Profile Function
  async function deleteProfile(id) {
    if (!confirm(`Are you sure you want to delete profile ${id}? This action cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/profiles/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete profile');
      }

      showToast(`Profile ${id} deleted.`);
      loadHistory();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to delete profile.');
    }
  }

  // Helper Toast & Clipboard Functions
  async function copyToClipboard(url) {
    if (!url) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const dummy = document.createElement('input');
        document.body.appendChild(dummy);
        dummy.value = url;
        dummy.select();
        document.execCommand('copy');
        document.body.removeChild(dummy);
      }
      showToast('Link copied to clipboard!');
    } catch (e) {
      showToast('Failed to copy link.');
    }
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // =========================================================================
  // Office Locations Manager & Calendar QR Code
  // =========================================================================
  const officePageUrlInput = document.getElementById('officePageUrlInput');
  const officeQrCanvas = document.getElementById('officeQrCanvas');
  const btnDownloadOfficeQr = document.getElementById('btnDownloadOfficeQr');
  const btnDownloadOfficeCard = document.getElementById('btnDownloadOfficeCard');
  const btnCopyOfficeUrl = document.getElementById('btnCopyOfficeUrl');
  const officeEditorForm = document.getElementById('officeEditorForm');
  const officeCompanyNameInput = document.getElementById('officeCompanyNameInput');
  const officeSubtitleInput = document.getElementById('officeSubtitleInput');
  const hqNameInput = document.getElementById('hqNameInput');
  const hqPhoneInput = document.getElementById('hqPhoneInput');
  const hqEmailInput = document.getElementById('hqEmailInput');
  const hqHoursInput = document.getElementById('hqHoursInput');
  const hqAddressInput = document.getElementById('hqAddressInput');
  const hqMapUrlInput = document.getElementById('hqMapUrlInput');
  const branchesEditorList = document.getElementById('branchesEditorList');
  const btnAddBranch = document.getElementById('btnAddBranch');
  const btnAddBranchSecondary = document.getElementById('btnAddBranchSecondary');
  const btnSaveOffices = document.getElementById('btnSaveOffices');

  let officeState = {
    companyName: 'ISDD',
    subtitle: 'Headquarters & Branch Offices',
    companyLogoUrl: '/assets/isdd-logo-light.png',
    headquarters: { name: 'Corporate Headquarters', address: '', phone: '', email: '', hours: '', mapUrl: '' },
    branches: []
  };

  function getOfficePageUrl() {
    const customDomain = (officeDomainInput?.value || customDomainInput?.value || '').trim();
    if (customDomain) {
      let cleanDomain = customDomain.replace(/\/+$/, '');
      if (!cleanDomain.startsWith('http://') && !cleanDomain.startsWith('https://')) {
        cleanDomain = 'https://' + cleanDomain;
      }
      return `${cleanDomain}/office`;
    }
    return `${window.location.protocol}//${window.location.host}/office`;
  }

  function renderQrToCanvas(canvas, url, size) {
    return new Promise((resolve) => {
      if (!canvas) return resolve();
      if (window.QRCode && window.QRCode.toCanvas) {
        window.QRCode.toCanvas(canvas, url, {
          width: size,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: { dark: '#0f172a', light: '#ffffff' }
        }, () => resolve());
      } else {
        const ctx = canvas.getContext('2d');
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(url)}`;
        img.onload = () => {
          canvas.width = size;
          canvas.height = size;
          ctx.drawImage(img, 0, 0, size, size);
          resolve();
        };
        img.onerror = () => resolve();
      }
    });
  }

  function renderOfficeQr() {
    const url = getOfficePageUrl();
    if (officePageUrlInput) officePageUrlInput.value = url;
    if (officeQrCanvas) renderQrToCanvas(officeQrCanvas, url, 220);
  }

  async function loadOffices() {
    if (!officeEditorForm) return;
    try {
      const res = await fetch('/api/offices');
      const data = await res.json();
      if (data.offices) {
        officeState = data.offices;
        populateOfficeForm();
      }
    } catch (err) {
      console.error('Failed to load office locations:', err);
    }
    renderOfficeQr();
  }

  function populateOfficeForm() {
    if (officeCompanyNameInput) officeCompanyNameInput.value = officeState.companyName || 'ISDD';
    if (officeSubtitleInput) officeSubtitleInput.value = officeState.subtitle || 'Headquarters & Branch Offices';
    const hq = officeState.headquarters || {};
    if (hqNameInput) hqNameInput.value = hq.name || 'Corporate Headquarters';
    if (hqPhoneInput) hqPhoneInput.value = hq.phone || '';
    if (hqEmailInput) hqEmailInput.value = hq.email || '';
    if (hqHoursInput) hqHoursInput.value = hq.hours || '';
    if (hqAddressInput) hqAddressInput.value = hq.address || '';
    if (hqMapUrlInput) hqMapUrlInput.value = hq.mapUrl || '';
    renderBranchesEditor();
  }

  function syncBranchesFromInputs() {
    if (!branchesEditorList) return;
    const cards = branchesEditorList.querySelectorAll('.branch-editor-card');
    officeState.branches = Array.from(cards).map((card, idx) => ({
      id: card.dataset.branchId || `BR-${idx + 1}`,
      name: card.querySelector('.branch-name-input')?.value || '',
      phone: card.querySelector('.branch-phone-input')?.value || '',
      email: card.querySelector('.branch-email-input')?.value || '',
      hours: card.querySelector('.branch-hours-input')?.value || '',
      address: card.querySelector('.branch-address-input')?.value || '',
      mapUrl: card.querySelector('.branch-map-input')?.value || ''
    }));
  }

  function renderBranchesEditor() {
    if (!branchesEditorList) return;
    const branches = Array.isArray(officeState.branches) ? officeState.branches : [];

    if (branches.length === 0) {
      branchesEditorList.innerHTML = `
        <div class="empty-history-state" style="padding: 1.5rem 1rem;">
          <p>No branch offices added yet. Click <strong>+ Add Branch</strong> to add a branch address.</p>
        </div>
      `;
      return;
    }

    branchesEditorList.innerHTML = branches.map((b, idx) => `
      <div class="office-editor-block branch-editor-card" data-branch-id="${escapeHtml(b.id || `BR-${idx + 1}`)}">
        <div class="office-editor-block-header">
          <span class="office-branch-number">Branch ${String(idx + 1).padStart(2, '0')}</span>
          <div class="branch-card-controls">
            ${idx > 0 ? `<button type="button" class="btn-icon-action btn-branch-up" data-index="${idx}" title="Move Up">↑</button>` : ''}
            ${idx < branches.length - 1 ? `<button type="button" class="btn-icon-action btn-branch-down" data-index="${idx}" title="Move Down">↓</button>` : ''}
            <button type="button" class="btn-icon-action btn-icon-delete btn-branch-remove" data-index="${idx}" title="Remove Branch">Remove</button>
          </div>
        </div>
        <div class="office-form-grid">
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label">Branch Name <span class="req">*</span></label>
            <input type="text" class="office-input branch-name-input" value="${escapeHtml(b.name || '')}" placeholder="e.g. Chennai Branch" required>
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label">Phone <span class="form-hint">(Optional)</span></label>
            <input type="text" class="office-input branch-phone-input" value="${escapeHtml(b.phone || '')}" placeholder="+91 98765 43210">
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label">Email(s) <span class="form-hint">(Optional, separate multiple with commas)</span></label>
            <input type="text" class="office-input branch-email-input" value="${escapeHtml(b.email || '')}" placeholder="branch@company.com, support@company.com">
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label">Working Hours <span class="form-hint">(Optional)</span></label>
            <input type="text" class="office-input branch-hours-input" value="${escapeHtml(b.hours || '')}" placeholder="Mon - Sat, 9:30 AM - 6:30 PM">
          </div>
        </div>
        <div class="form-group" style="margin-top: 1rem; margin-bottom: 1rem;">
          <label class="form-label">Branch Full Address <span class="req">*</span></label>
          <textarea class="content-textarea branch-address-input" style="min-height: 90px;" placeholder="Door No / Street&#10;Area / City - PIN" required>${escapeHtml(b.address || '')}</textarea>
        </div>
        <div class="form-group" style="margin-bottom: 0;">
          <label class="form-label">Google Maps Link <span class="form-hint">(Optional)</span></label>
          <input type="url" class="office-input branch-map-input" value="${escapeHtml(b.mapUrl || '')}" placeholder="https://maps.google.com/...">
        </div>
      </div>
    `).join('');

    branchesEditorList.querySelectorAll('.btn-branch-up').forEach(btn => {
      btn.addEventListener('click', () => {
        syncBranchesFromInputs();
        const i = Number(btn.dataset.index);
        if (i > 0) {
          const temp = officeState.branches[i - 1];
          officeState.branches[i - 1] = officeState.branches[i];
          officeState.branches[i] = temp;
          renderBranchesEditor();
        }
      });
    });

    branchesEditorList.querySelectorAll('.btn-branch-down').forEach(btn => {
      btn.addEventListener('click', () => {
        syncBranchesFromInputs();
        const i = Number(btn.dataset.index);
        if (i < officeState.branches.length - 1) {
          const temp = officeState.branches[i + 1];
          officeState.branches[i + 1] = officeState.branches[i];
          officeState.branches[i] = temp;
          renderBranchesEditor();
        }
      });
    });

    branchesEditorList.querySelectorAll('.btn-branch-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        syncBranchesFromInputs();
        const i = Number(btn.dataset.index);
        officeState.branches.splice(i, 1);
        renderBranchesEditor();
      });
    });
  }

  function addNewBranch() {
    syncBranchesFromInputs();
    const nextNum = (officeState.branches?.length || 0) + 1;
    officeState.branches.push({
      id: `BR-${Date.now().toString(36).toUpperCase()}`,
      name: `Branch Office ${nextNum}`,
      address: '',
      phone: '',
      email: '',
      hours: '',
      mapUrl: ''
    });
    renderBranchesEditor();
    const cards = branchesEditorList.querySelectorAll('.branch-editor-card');
    if (cards.length > 0) {
      cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  if (btnAddBranch) btnAddBranch.addEventListener('click', addNewBranch);
  if (btnAddBranchSecondary) btnAddBranchSecondary.addEventListener('click', addNewBranch);

  if (officeEditorForm) {
    officeEditorForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncBranchesFromInputs();

      const payload = {
        companyName: officeCompanyNameInput?.value.trim() || 'ISDD',
        subtitle: officeSubtitleInput?.value.trim() || 'Headquarters & Branch Offices',
        companyLogoUrl: officeState.companyLogoUrl || '/assets/isdd-logo-light.png',
        headquarters: {
          id: 'HQ',
          name: hqNameInput?.value.trim() || 'Corporate Headquarters',
          phone: hqPhoneInput?.value.trim() || '',
          email: hqEmailInput?.value.trim() || '',
          hours: hqHoursInput?.value.trim() || '',
          address: hqAddressInput?.value || '',
          mapUrl: hqMapUrlInput?.value.trim() || ''
        },
        branches: officeState.branches
      };

      if (!payload.headquarters.address.trim()) {
        showToast('Please enter the Headquarters address.');
        return;
      }

      btnSaveOffices.disabled = true;
      btnSaveOffices.textContent = 'Saving Office Locations...';

      try {
        const res = await fetch('/api/offices', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to save office locations.');
        }

        officeState = data.offices;
        populateOfficeForm();
        renderOfficeQr();
        checkStorageHealth();

        showToast(data.warning ? `Saved locally: ${data.warning}` : 'Office locations saved live!');
      } catch (err) {
        console.error(err);
        showToast(err.message || 'Failed to save office locations.');
      } finally {
        btnSaveOffices.disabled = false;
        btnSaveOffices.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
            <polyline points="17 21 17 13 7 13 7 21"></polyline>
            <polyline points="7 3 7 8 15 8"></polyline>
          </svg>
          Save Office Locations Live
        `;
      }
    });
  }

  if (btnCopyOfficeUrl) {
    btnCopyOfficeUrl.addEventListener('click', () => copyToClipboard(getOfficePageUrl()));
  }

  if (btnDownloadOfficeQr) {
    btnDownloadOfficeQr.addEventListener('click', async () => {
      const url = getOfficePageUrl();
      const hiResCanvas = document.createElement('canvas');
      await renderQrToCanvas(hiResCanvas, url, 1024);
      const link = document.createElement('a');
      link.download = 'Office-Locations-QR.png';
      link.href = hiResCanvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Downloaded high-res Office-Locations-QR.png!');
    });
  }

  if (btnDownloadOfficeCard) {
    btnDownloadOfficeCard.addEventListener('click', async () => {
      const url = getOfficePageUrl();
      const company = (officeCompanyNameInput?.value || officeState.companyName || 'ISDD').trim();

      const qrTemp = document.createElement('canvas');
      await renderQrToCanvas(qrTemp, url, 720);

      const card = document.createElement('canvas');
      card.width = 960;
      card.height = 1180;
      const ctx = card.getContext('2d');

      // White print-ready background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, card.width, card.height);

      // Subtle outer border
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 8;
      ctx.strokeRect(24, 24, card.width - 48, card.height - 48);

      // Top corporate accent bar
      ctx.fillStyle = '#4f46e5';
      ctx.fillRect(24, 24, card.width - 48, 22);

      // Company header text
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(company, card.width / 2, 130);

      ctx.fillStyle = '#475569';
      ctx.font = '600 30px sans-serif';
      ctx.fillText('Headquarters & Branch Offices', card.width / 2, 185);

      // QR code centered
      ctx.drawImage(qrTemp, (card.width - 720) / 2, 240, 720, 720);

      // Scan callout
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('SCAN FOR OFFICE LOCATIONS', card.width / 2, 1030);

      ctx.fillStyle = '#64748b';
      ctx.font = '24px monospace';
      ctx.fillText(url.length > 52 ? url.slice(0, 49) + '...' : url, card.width / 2, 1085);

      const link = document.createElement('a');
      link.download = 'Calendar-Office-QR-Card.png';
      link.href = card.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Downloaded Calendar-Office-QR-Card.png!');
    });
  }

  // Initial load
  checkStorageHealth();
  loadHistory();
  loadOffices();
});
