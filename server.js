require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize Supabase Client if credentials are provided
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

let supabase = null;
if (SUPABASE_URL && SUPABASE_KEY && SUPABASE_URL.startsWith('http')) {
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
    console.log('⚡ Supabase database & storage client initialized!');
  } catch (err) {
    console.warn('Failed to initialize Supabase client:', err.message);
  }
} else {
  console.log('ℹ️ Supabase keys not set. Running in Local Memory / JSON mode.');
}

// Local Storage Fallbacks for Dev/Offline Mode
const IS_VERCEL = !!process.env.VERCEL;
const BASE_DIR = IS_VERCEL ? os.tmpdir() : __dirname;
const DATA_DIR = path.join(BASE_DIR, 'data');
const UPLOADS_DIR = path.join(BASE_DIR, 'uploads');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
const OFFICES_FILE = path.join(DATA_DIR, 'offices.json');

const DEFAULT_OFFICE_DATA = {
  companyName: 'ISDD',
  subtitle: 'Head Office & Branch Offices',
  companyLogoUrl: '/assets/isdd-logo-light.png',
  headquarters: {
    name: 'Head Office',
    address: 'Update your Head Office address in the Office Locations manager.',
    phone: '',
    email: '',
    hours: '',
    mapUrl: ''
  },
  branches: [
    {
      id: 'BR-1',
      name: 'Branch Office 1',
      address: 'Update your Branch Office address in the Office Locations manager.',
      phone: '',
      email: '',
      hours: '',
      mapUrl: ''
    }
  ],
  updatedAt: null
};

let memoryProfiles = {};
let memoryOffices = null;

function writeLocalProfiles() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(PROFILES_FILE, JSON.stringify(memoryProfiles, null, 2), 'utf8');
  } catch (e) {}
}

function writeLocalOffices(officeData) {
  memoryOffices = officeData;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(OFFICES_FILE, JSON.stringify(officeData, null, 2), 'utf8');
  } catch (e) {}
}

function normalizeLocationItem(item, fallbackName, fallbackId) {
  const safe = item && typeof item === 'object' ? item : {};
  return {
    id: String(safe.id || fallbackId || '').trim() || fallbackId,
    name: String(safe.name || fallbackName || '').trim(),
    address: String(safe.address || '').replace(/\r\n/g, '\n').trim(),
    phone: String(safe.phone || '').trim(),
    email: String(safe.email || '').trim(),
    hours: String(safe.hours || '').trim(),
    mapUrl: String(safe.mapUrl || '').trim()
  };
}

function normalizeOfficePayload(payload) {
  const safe = payload && typeof payload === 'object' ? payload : {};
  const branchesRaw = Array.isArray(safe.branches) ? safe.branches : [];
  const hq = normalizeLocationItem(safe.headquarters, 'Head Office', 'HQ');
  if (!hq.name) hq.name = 'Head Office';

  return {
    companyName: String(safe.companyName || 'ISDD').trim() || 'ISDD',
    subtitle: String(safe.subtitle || 'Head Office & Branch Offices').trim() || 'Head Office & Branch Offices',
    companyLogoUrl: String(safe.companyLogoUrl || '/assets/isdd-logo-light.png').trim() || '/assets/isdd-logo-light.png',
    headquarters: hq,
    branches: branchesRaw.map((branch, idx) => normalizeLocationItem(branch, `Branch Office ${idx + 1}`, `BR-${idx + 1}`)),
    updatedAt: safe.updatedAt || new Date().toISOString()
  };
}

function initStorage() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    if (!fs.existsSync(PROFILES_FILE)) {
      fs.writeFileSync(PROFILES_FILE, JSON.stringify({}), 'utf8');
    } else {
      const raw = fs.readFileSync(PROFILES_FILE, 'utf8');
      memoryProfiles = JSON.parse(raw) || {};
    }
    if (fs.existsSync(OFFICES_FILE)) {
      const rawOffices = fs.readFileSync(OFFICES_FILE, 'utf8');
      memoryOffices = normalizeOfficePayload(JSON.parse(rawOffices));
    }
  } catch (e) {}
}
initStorage();

function formatSupabaseError(rawMessage) {
  const msg = String(rawMessage || '').trim();
  if (!msg) return 'Unknown Supabase error';
  if (msg.includes('hibernation-pool') || msg.includes('526') || msg.includes('<!DOCTYPE html')) {
    return "Supabase project is paused/hibernating (Cloudflare Error 526). Open https://supabase.com/dashboard and click 'Restore project' to bring your database and employee QR links back online.";
  }
  return msg.length > 220 ? msg.slice(0, 217) + '...' : msg;
}

function getLocalNetworkIp() {
  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const net of interfaces[name]) {
        if (net.family === 'IPv4' && !net.internal) return net.address;
      }
    }
  } catch (e) {}
  return 'localhost';
}

function generateUniqueId() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Multer memory storage (Ideal for Supabase & Serverless)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'companyLogo', maxCount: 1 }
]);

// Middleware
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

if (fs.existsSync(UPLOADS_DIR)) {
  app.use('/uploads', express.static(UPLOADS_DIR));
}

// API Endpoint: Network Info & Storage Health
app.get('/api/network-info', async (req, res) => {
  const hostIp = getLocalNetworkIp();
  const hostHeader = req.get('host') || `${hostIp}:${PORT}`;
  const protocol = req.headers['x-forwarded-proto'] || (IS_VERCEL ? 'https' : req.protocol || 'http');

  let profilesTableOk = false;
  let officesTableOk = false;
  let supabaseError = null;

  if (supabase) {
    try {
      const { error: pErr } = await supabase.from('employee_profiles').select('id').limit(1);
      if (pErr) supabaseError = formatSupabaseError(pErr.message);
      else profilesTableOk = true;
    } catch (e) {
      supabaseError = formatSupabaseError(e.message);
    }

    try {
      const { error: oErr } = await supabase.from('office_locations').select('id').limit(1);
      if (!oErr) officesTableOk = true;
    } catch (e) {}
  }

  res.json({
    hostIp,
    port: PORT,
    baseUrl: `${protocol}://${hostHeader}`,
    isVercel: IS_VERCEL,
    supabaseActive: !!supabase,
    profilesTableOk,
    officesTableOk,
    supabaseError
  });
});

// API Endpoint: Create Profile
app.post('/api/profiles', upload, async (req, res) => {
  try {
    const content = (req.body.content || '').replace(/\r\n/g, '\n');
    if (!content.trim()) {
      return res.status(400).json({ error: 'Employee content/text is required.' });
    }

    const id = generateUniqueId();
    let photoUrl = '/assets/default-avatar.svg';
    let companyLogoUrl = '/assets/isdd-logo-light.png';

    const photoFile = req.files && req.files['photo'] ? req.files['photo'][0] : null;
    const companyLogoFile = req.files && req.files['companyLogo'] ? req.files['companyLogo'][0] : null;

    // 1. Upload Employee Photo
    if (photoFile) {
      if (supabase) {
        try {
          const ext = path.extname(photoFile.originalname) || '.jpg';
          const fileName = `photo-${id}-${Date.now()}${ext}`;
          
          const { error: uploadError } = await supabase.storage
            .from('employee-photos')
            .upload(fileName, photoFile.buffer, {
              contentType: photoFile.mimetype || 'image/jpeg',
              upsert: true
            });

          if (uploadError) {
            console.warn('Supabase photo upload warning:', uploadError.message);
            photoUrl = `data:${photoFile.mimetype};base64,${photoFile.buffer.toString('base64')}`;
          } else {
            const { data: publicUrlData } = supabase.storage
              .from('employee-photos')
              .getPublicUrl(fileName);
            photoUrl = publicUrlData.publicUrl;
          }
        } catch (e) {
          console.error('Supabase Storage Exception (photo):', e);
          photoUrl = `data:${photoFile.mimetype};base64,${photoFile.buffer.toString('base64')}`;
        }
      } else {
        const mimeType = photoFile.mimetype || 'image/jpeg';
        photoUrl = `data:${mimeType};base64,${photoFile.buffer.toString('base64')}`;
      }
    } else if (req.body.photoBase64) {
      photoUrl = req.body.photoBase64;
    }

    // 2. Upload Company Logo (if uploaded)
    if (companyLogoFile) {
      if (supabase) {
        try {
          const ext = path.extname(companyLogoFile.originalname) || '.png';
          const fileName = `logo-${id}-${Date.now()}${ext}`;
          
          const { error: logoUploadError } = await supabase.storage
            .from('employee-photos')
            .upload(fileName, companyLogoFile.buffer, {
              contentType: companyLogoFile.mimetype || 'image/png',
              upsert: true
            });

          if (logoUploadError) {
            console.warn('Supabase logo upload warning:', logoUploadError.message);
            companyLogoUrl = `data:${companyLogoFile.mimetype};base64,${companyLogoFile.buffer.toString('base64')}`;
          } else {
            const { data: publicUrlData } = supabase.storage
              .from('employee-photos')
              .getPublicUrl(fileName);
            companyLogoUrl = publicUrlData.publicUrl;
          }
        } catch (e) {
          console.error('Supabase Storage Exception (company logo):', e);
          companyLogoUrl = `data:${companyLogoFile.mimetype};base64,${companyLogoFile.buffer.toString('base64')}`;
        }
      } else {
        const mimeType = companyLogoFile.mimetype || 'image/png';
        companyLogoUrl = `data:${mimeType};base64,${companyLogoFile.buffer.toString('base64')}`;
      }
    } else if (req.body.companyLogoBase64) {
      companyLogoUrl = req.body.companyLogoBase64;
    }

    const newProfile = {
      id,
      photoUrl,
      companyLogoUrl,
      content,
      createdAt: new Date().toISOString()
    };

    // 3. Save Profile
    let storageWarning = null;
    if (supabase) {
      const { error: dbError } = await supabase
        .from('employee_profiles')
        .insert([{
          id,
          photo_url: photoUrl,
          company_logo_url: companyLogoUrl,
          content,
          created_at: newProfile.createdAt
        }]);

      if (dbError) {
        const cleanErr = formatSupabaseError(dbError.message);
        console.error('Supabase DB Insert Error:', cleanErr);
        storageWarning = `${cleanErr} Saved locally only.`;
        memoryProfiles[id] = newProfile;
        writeLocalProfiles();
      }
    } else {
      memoryProfiles[id] = newProfile;
      writeLocalProfiles();
      if (IS_VERCEL) {
        storageWarning = 'Supabase is not configured on Vercel; temporary storage may expire.';
      }
    }

    const hostHeader = req.get('host') || `${getLocalNetworkIp()}:${PORT}`;
    const protocol = req.headers['x-forwarded-proto'] || (IS_VERCEL ? 'https' : req.protocol || 'http');
    const shareableUrl = `${protocol}://${hostHeader}/e/${id}`;

    res.json({
      success: true,
      id,
      shareableUrl,
      profile: newProfile,
      warning: storageWarning
    });
  } catch (error) {
    console.error('Error creating profile:', error);
    res.status(500).json({ error: 'Failed to create employee profile: ' + error.message });
  }
});

// API Endpoint: Fetch Profile by ID
app.get('/api/profiles/:id', async (req, res) => {
  const id = req.params.id.toUpperCase();

  // Try fetching from Supabase first
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('employee_profiles')
        .select('*')
        .eq('id', id)
        .single();

      if (data && !error) {
        return res.json({
          id: data.id,
          photoUrl: data.photo_url || '/assets/default-avatar.svg',
          companyLogoUrl: data.company_logo_url || '/assets/isdd-logo-light.png',
          content: data.content,
          createdAt: data.created_at
        });
      }
    } catch (e) {
      console.warn('Supabase fetch exception:', e.message);
    }
  }

  // Fallback to local memory / file profiles
  let profile = memoryProfiles[id];
  if (!profile) {
    try {
      if (fs.existsSync(PROFILES_FILE)) {
        const raw = fs.readFileSync(PROFILES_FILE, 'utf8');
        const profiles = JSON.parse(raw);
        profile = profiles[id];
      }
    } catch (e) {}
  }

  if (!profile) {
    return res.status(404).json({ error: 'Employee profile not found.' });
  }

  if (!profile.companyLogoUrl || profile.companyLogoUrl.includes('isdd-logo-dark.jpg')) {
    profile.companyLogoUrl = '/assets/isdd-logo-light.png';
  }

  res.json(profile);
});

// API Endpoint: List All Profiles (History)
app.get('/api/profiles', async (req, res) => {
  let list = [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('employee_profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (data && !error) {
        list = data.map(item => ({
          id: item.id,
          photoUrl: item.photo_url || '/assets/default-avatar.svg',
          companyLogoUrl: item.company_logo_url || '/assets/isdd-logo-light.png',
          content: item.content,
          createdAt: item.created_at
        }));
        return res.json({ profiles: list });
      }
    } catch (e) {
      console.warn('Supabase list exception:', e.message);
    }
  }

  // Local fallback
  try {
    if (fs.existsSync(PROFILES_FILE)) {
      const raw = fs.readFileSync(PROFILES_FILE, 'utf8');
      memoryProfiles = JSON.parse(raw) || {};
    }
  } catch (e) {}

  list = Object.values(memoryProfiles).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ profiles: list });
});

// API Endpoint: Update Profile by ID (Live Edit without changing QR link)
app.put('/api/profiles/:id', upload, async (req, res) => {
  try {
    const id = req.params.id.toUpperCase();
    const content = (req.body.content || '').replace(/\r\n/g, '\n');

    if (!content.trim()) {
      return res.status(400).json({ error: 'Employee content is required.' });
    }

    // Fetch existing profile to retain URLs if unchanged
    let existingProfile = null;
    if (supabase) {
      const { data } = await supabase.from('employee_profiles').select('*').eq('id', id).single();
      if (data) {
        existingProfile = {
          photoUrl: data.photo_url,
          companyLogoUrl: data.company_logo_url
        };
      }
    }
    if (!existingProfile) {
      existingProfile = memoryProfiles[id] || {
        photoUrl: '/assets/default-avatar.svg',
        companyLogoUrl: '/assets/isdd-logo-light.png'
      };
    }

    let photoUrl = existingProfile.photoUrl || '/assets/default-avatar.svg';
    let companyLogoUrl = existingProfile.companyLogoUrl || '/assets/isdd-logo-light.png';

    const photoFile = req.files && req.files['photo'] ? req.files['photo'][0] : null;
    const companyLogoFile = req.files && req.files['companyLogo'] ? req.files['companyLogo'][0] : null;

    // 1. New Employee Photo if provided
    if (photoFile) {
      if (supabase) {
        try {
          const ext = path.extname(photoFile.originalname) || '.jpg';
          const fileName = `photo-${id}-${Date.now()}${ext}`;
          
          const { error: uploadError } = await supabase.storage
            .from('employee-photos')
            .upload(fileName, photoFile.buffer, {
              contentType: photoFile.mimetype || 'image/jpeg',
              upsert: true
            });

          if (!uploadError) {
            const { data: publicUrlData } = supabase.storage
              .from('employee-photos')
              .getPublicUrl(fileName);
            photoUrl = publicUrlData.publicUrl;
          } else {
            photoUrl = `data:${photoFile.mimetype};base64,${photoFile.buffer.toString('base64')}`;
          }
        } catch (e) {
          photoUrl = `data:${photoFile.mimetype};base64,${photoFile.buffer.toString('base64')}`;
        }
      } else {
        const mimeType = photoFile.mimetype || 'image/jpeg';
        photoUrl = `data:${mimeType};base64,${photoFile.buffer.toString('base64')}`;
      }
    } else if (req.body.photoBase64) {
      photoUrl = req.body.photoBase64;
    }

    // 2. New Company Logo if provided
    if (companyLogoFile) {
      if (supabase) {
        try {
          const ext = path.extname(companyLogoFile.originalname) || '.png';
          const fileName = `logo-${id}-${Date.now()}${ext}`;
          
          const { error: logoUploadError } = await supabase.storage
            .from('employee-photos')
            .upload(fileName, companyLogoFile.buffer, {
              contentType: companyLogoFile.mimetype || 'image/png',
              upsert: true
            });

          if (!logoUploadError) {
            const { data: publicUrlData } = supabase.storage
              .from('employee-photos')
              .getPublicUrl(fileName);
            companyLogoUrl = publicUrlData.publicUrl;
          } else {
            companyLogoUrl = `data:${companyLogoFile.mimetype};base64,${companyLogoFile.buffer.toString('base64')}`;
          }
        } catch (e) {
          companyLogoUrl = `data:${companyLogoFile.mimetype};base64,${companyLogoFile.buffer.toString('base64')}`;
        }
      } else {
        const mimeType = companyLogoFile.mimetype || 'image/png';
        companyLogoUrl = `data:${mimeType};base64,${companyLogoFile.buffer.toString('base64')}`;
      }
    } else if (req.body.companyLogoBase64) {
      companyLogoUrl = req.body.companyLogoBase64;
    }

    const updatedProfile = {
      id,
      photoUrl,
      companyLogoUrl,
      content,
      updatedAt: new Date().toISOString(),
      createdAt: existingProfile.createdAt || new Date().toISOString()
    };

    // Save update in DB / memory
    let storageWarning = null;
    if (supabase) {
      const { error: dbError } = await supabase
        .from('employee_profiles')
        .update({
          photo_url: photoUrl,
          company_logo_url: companyLogoUrl,
          content
        })
        .eq('id', id);

      if (dbError) {
        const cleanErr = formatSupabaseError(dbError.message);
        console.error('Supabase DB Update Error:', cleanErr);
        storageWarning = `${cleanErr} Saved locally only.`;
        memoryProfiles[id] = updatedProfile;
        writeLocalProfiles();
      }
    } else {
      memoryProfiles[id] = updatedProfile;
      writeLocalProfiles();
    }

    res.json({
      success: true,
      message: 'Profile updated live successfully!',
      profile: updatedProfile,
      warning: storageWarning
    });

  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).json({ error: 'Failed to update employee profile: ' + err.message });
  }
});

// API Endpoint: Delete Profile by ID
app.delete('/api/profiles/:id', async (req, res) => {
  const id = req.params.id.toUpperCase();

  try {
    if (supabase) {
      await supabase.from('employee_profiles').delete().eq('id', id);
    }

    delete memoryProfiles[id];
    try {
      if (fs.existsSync(PROFILES_FILE)) {
        fs.writeFileSync(PROFILES_FILE, JSON.stringify(memoryProfiles, null, 2), 'utf8');
      }
    } catch (e) {}

    res.json({ success: true, message: `Profile ${id} deleted successfully.` });
  } catch (err) {
    console.error('Error deleting profile:', err);
    res.status(500).json({ error: 'Failed to delete profile: ' + err.message });
  }
});

// API Endpoint: Fetch Office Locations (Headquarters & Branches)
app.get('/api/offices', async (req, res) => {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('office_locations')
        .select('*')
        .eq('id', 'MAIN')
        .single();

      if (data && !error && data.data) {
        return res.json({
          offices: normalizeOfficePayload({
            ...data.data,
            updatedAt: data.updated_at || data.data.updatedAt
          }),
          source: 'supabase'
        });
      }
    } catch (e) {
      console.warn('Supabase offices fetch exception:', e.message);
    }
  }

  let localData = memoryOffices;
  if (!localData) {
    try {
      if (fs.existsSync(OFFICES_FILE)) {
        const raw = fs.readFileSync(OFFICES_FILE, 'utf8');
        localData = normalizeOfficePayload(JSON.parse(raw));
        memoryOffices = localData;
      }
    } catch (e) {}
  }

  res.json({
    offices: localData || { ...DEFAULT_OFFICE_DATA },
    source: localData ? 'local' : 'default'
  });
});

// API Endpoint: Save / Update Office Locations Live (without changing QR URL)
app.put('/api/offices', async (req, res) => {
  try {
    const normalized = normalizeOfficePayload(req.body);
    if (!normalized.headquarters.address) {
      return res.status(400).json({ error: 'Head Office address is required.' });
    }

    normalized.updatedAt = new Date().toISOString();

    let storageWarning = null;
    if (supabase) {
      const { error: dbError } = await supabase
        .from('office_locations')
        .upsert([{
          id: 'MAIN',
          data: normalized,
          updated_at: normalized.updatedAt
        }], { onConflict: 'id' });

      if (dbError) {
        const cleanErr = formatSupabaseError(dbError.message);
        console.error('Supabase Office Save Error:', cleanErr);
        storageWarning = `${cleanErr} Run the updated supabase_schema.sql if needed. Saved locally for now.`;
        writeLocalOffices(normalized);
      } else {
        writeLocalOffices(normalized);
      }
    } else {
      writeLocalOffices(normalized);
      if (IS_VERCEL) {
        storageWarning = 'Supabase is not configured on Vercel; office edits may reset on cold start.';
      }
    }

    res.json({
      success: true,
      message: 'Office locations updated live!',
      offices: normalized,
      warning: storageWarning
    });
  } catch (err) {
    console.error('Error saving office locations:', err);
    res.status(500).json({ error: 'Failed to save office locations: ' + err.message });
  }
});

// Route for Office Locations Page (Calendar QR destination)
app.get(['/office', '/offices'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'office.html'));
});

// Route for Profile View page
app.get('/e/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'profile.html'));
});

// Root fallback
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Local Dev Listener
if (require.main === module && !IS_VERCEL) {
  function startServer(targetPort) {
    const server = app.listen(targetPort, '0.0.0.0', () => {
      const localIp = getLocalNetworkIp();
      console.log(`====================================================`);
      console.log(`Employee Profile Link Generator running at:`);
      console.log(`Local:   http://localhost:${targetPort}`);
      console.log(`Network: http://${localIp}:${targetPort}`);
      console.log(`Supabase Integration: ${supabase ? 'ACTIVE ⚡' : 'INACTIVE (Set keys in .env)'}`);
      console.log(`====================================================`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        const nextPort = Number(targetPort) + 1;
        console.log(`⚠️ Port ${targetPort} in use, trying port ${nextPort}...`);
        startServer(nextPort);
      } else {
        console.error('Server error:', err);
      }
    });
  }

  startServer(PORT);
}

module.exports = app;
