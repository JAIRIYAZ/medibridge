# 💻 MediBridge Technology Stack

## Overview
Complete breakdown of every technology, library, and API used in MediBridge, with explanations of **why** each choice was made.

---

## 🖥️ Backend Technologies

### 1. **Node.js (v18+)**
**What**: JavaScript runtime built on Chrome's V8 engine  
**Why**: 
- Same language (JavaScript) for frontend and backend = easier development
- Non-blocking I/O perfect for AI API calls and database queries
- Huge ecosystem (npm) with packages for everything
- Fast execution with V8 optimization

**Used For**:
- Running the Express server
- Handling concurrent API requests
- Processing AI responses asynchronously

---

### 2. **Express.js (v5.x)**
**What**: Minimal and flexible Node.js web framework  
**Why**:
- **Simple setup**: Just 5 files for complete API (auth, patients, doctors, ai, appointments)
- **Middleware support**: Clean code with `protect()`, `requireRole()`, `upload.single()`
- **RESTful design**: HTTP methods (GET/POST/PUT/DELETE) map naturally to CRUD
- **Lightweight**: No bloat, only what we need

**Used For**:
```javascript
// Clean route definitions
app.use('/api/auth', authRoutes);
app.use('/api/patients', protect, patientRoutes);
app.use('/api/ai', protect, aiRoutes);
```

**Alternatives Considered**:
- Nest.js: Too opinionated, overkill for our size
- Fastify: Faster but smaller ecosystem
- Koa: Less middleware support

---

### 3. **MongoDB Atlas (Cloud NoSQL Database)**
**What**: Cloud-hosted MongoDB database  
**Why**:
- **Flexible schema**: Healthcare data varies (some patients have lab results, others don't)
- **Subdocuments**: Perfect for nested data like medications array, override requests
- **No JOINs**: Arrays and refs eliminate complex SQL joins
- **JSON-like**: Matches JavaScript objects perfectly
- **Cloud-hosted**: No local setup, works anywhere
- **Free tier**: 512MB free forever

**Used For**:
```javascript
// Complex nested data structures
{
  id: "P001",
  name: "John Doe",
  medications: [
    { name: "Metformin", dosage: "500mg", frequency: "2x daily" }
  ],
  medicineOverrides: [
    {
      medicine: { drug: "Aspirin", dosage: "75mg" },
      status: "pending",
      doctorResponse: { message: "...", canTake: false }
    }
  ]
}
```

**Alternatives Considered**:
- PostgreSQL: Too rigid schema, JOINs needed
- MySQL: Same issues as PostgreSQL
- Firebase: Vendor lock-in, complex querying

---

### 4. **Mongoose (ODM)**
**What**: Object Data Modeling library for MongoDB  
**Why**:
- **Schema validation**: Ensures data integrity before saving
- **Type casting**: Automatically converts strings to numbers, dates, etc.
- **Middleware**: Hooks like `pre('save')` for password hashing
- **Relationships**: `ref` for patient → doctor relationships
- **Clean queries**: `.find()`, `.findById()`, `.populate()` instead of raw MongoDB

**Used For**:
```javascript
const patientSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  medications: [{
    name: String,
    dosage: String,
    frequency: String
  }],
  assignedDoctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' }
});
```

---

### 5. **Groq AI SDK**
**What**: JavaScript SDK for Groq's ultra-fast AI inference platform  
**Why**:
- **Speed**: 250+ tokens/second (10x faster than OpenAI)
- **Latest models**: Llama 3.3 70B (top performance), Llama 4 Scout Vision (OCR)
- **Simple API**: Similar to OpenAI, easy to use
- **Free tier**: Generous limits for development
- **Vision support**: Llama 4 Scout handles image inputs (medicine photos)

**Models Used**:

#### **llama-3.3-70b-versatile**
- Health summaries
- Chatbot conversations
- Voice AI responses
- Risk analysis for medicine safety
- Lab result analysis
- Prescription suggestions

```javascript
const completion = await groq.chat.completions.create({
  model: "llama-3.3-70b-versatile",
  messages: [
    { role: "system", content: "You are a medical AI assistant..." },
    { role: "user", content: "Explain my blood sugar of 180 mg/dL" }
  ],
  temperature: 0.7,
  max_tokens: 500
});
```

#### **meta-llama/llama-4-scout-17b-16e-instruct** (Vision)
- OCR from medicine photos
- Extracts: drug name, dosage, frequency

```javascript
const visionResponse = await groq.chat.completions.create({
  model: "meta-llama/llama-4-scout-17b-16e-instruct",
  messages: [{
    role: "user",
    content: [
      { type: "text", text: "Extract medicine details from this image" },
      { type: "image_url", image_url: { url: `data:image/jpeg;base64,${base64}` }}
    ]
  }]
});
```

**Alternatives Considered**:
- OpenAI: Slower (20-30 tokens/sec), more expensive
- Claude: No vision API yet
- Google Gemini: Slower, less accurate for medical text

---

### 6. **Multer (File Upload)**
**What**: Node.js middleware for handling multipart/form-data  
**Why**:
- **Simple**: 5 lines to set up file uploads
- **Flexible storage**: Memory for AI images, disk for profile pics
- **File filtering**: Restrict to images only
- **Size limits**: Prevent huge uploads

**Used For**:
```javascript
// Profile pictures (saved to disk)
const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});

// Medicine photos (processed in memory, not saved)
const memoryUpload = multer({ storage: multer.memoryStorage() });
```

---

### 7. **JSON Web Tokens (JWT)**
**What**: Stateless authentication tokens  
**Why**:
- **Stateless**: Server doesn't store sessions, scales easily
- **Secure**: Signed with secret key, can't be tampered
- **Includes data**: Token contains user ID, role, expiry
- **Standard**: Works with any client (web, mobile, API)

**Used For**:
```javascript
// Login: Generate token
const token = jwt.sign(
  { id: user._id, username: user.username, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: '24h' }
);

// Protected routes: Verify token
const protect = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  req.user = decoded;
  next();
};
```

---

### 8. **Bcrypt**
**What**: Password hashing library  
**Why**:
- **Industry standard**: Used by millions of apps
- **Salt included**: Each password gets unique salt (prevents rainbow tables)
- **Slow by design**: Brute force attacks take years
- **One-way hash**: Can't reverse to get original password

**Used For**:
```javascript
// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Compare during login
const isMatch = await bcrypt.compare(password, user.password);
```

---

## 🎨 Frontend Technologies

### 9. **React 18**
**What**: JavaScript library for building user interfaces  
**Why**:
- **Component-based**: Reusable UI pieces (MedicineScanner, VoiceAI, Chatbot)
- **Declarative**: "What to show" not "how to update DOM"
- **Hooks**: useState, useEffect, useRef for state and side effects
- **Virtual DOM**: Fast updates without full page reload
- **Ecosystem**: Huge community, lots of examples

**Used For**:
```javascript
// Medicine scanner component
const MedicineScanner = ({ patient }) => {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [countdown, setCountdown] = useState(5);
  const videoRef = useRef(null);
  
  useEffect(() => {
    if (scanning && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [scanning, countdown]);
  
  return <div>...</div>;
};
```

**Alternatives Considered**:
- Vue: Smaller ecosystem, not as popular
- Angular: Too heavy, TypeScript required
- Svelte: Less mature, fewer jobs

---

### 10. **Vite**
**What**: Next-generation frontend build tool  
**Why**:
- **Lightning fast**: Instant dev server start (500ms vs Webpack 30s)
- **Hot Module Replacement**: Changes appear instantly without refresh
- **Optimized builds**: Tree-shaking, code splitting automatic
- **Simple config**: Just 10 lines for proxy setup
- **Native ESM**: Uses browser's module system in dev

**Used For**:
```javascript
// vite.config.js
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
})
```

**Alternatives Considered**:
- Create React App: Slow, outdated
- Webpack: Complex config, slow builds
- Parcel: Less control, fewer features

---

### 11. **Tailwind CSS**
**What**: Utility-first CSS framework  
**Why**:
- **Fast development**: `className="bg-blue-500 p-4 rounded"` vs writing CSS
- **Consistent design**: Fixed color palette, spacing scale
- **No naming**: No class name debates (`.card` vs `.medical-card`)
- **Responsive**: `md:flex lg:grid` for breakpoints
- **Tree-shaking**: Unused styles purged in production

**Used For**:
```javascript
<div className="bg-gradient-to-br from-teal-50 to-teal-100 p-8 rounded-2xl shadow-lg">
  <h2 className="text-2xl font-bold text-teal-900 mb-4">Medicine Scanner</h2>
  <button className="px-6 py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition">
    Scan Medicine
  </button>
</div>
```

**Alternatives Considered**:
- Bootstrap: Too opinionated, harder to customize
- Material-UI: Heavy bundle, React-specific syntax
- Plain CSS: Too much code, hard to maintain

---

### 12. **Axios**
**What**: Promise-based HTTP client  
**Why**:
- **Interceptors**: Automatically add JWT token to all requests
- **Error handling**: `.catch()` handles network errors cleanly
- **Automatic JSON**: Parses response.data automatically
- **Timeout support**: Prevent hanging requests
- **Better syntax**: `axios.get()` vs `fetch().then().then()`

**Used For**:
```javascript
// api.js - Centralized API client
const api = axios.create({
  baseURL: '/api',
  timeout: 30000
});

// Add JWT token to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Simple API calls
const scanMedicine = (formData) => api.post('/ai/medicine-scan', formData);
```

---

## 🌐 Browser APIs (Zero External Libraries!)

### 13. **MediaDevices Camera API**
**What**: Native browser API for camera access  
**Why**:
- **No library needed**: No react-webcam or external dependencies
- **Full control**: Select camera (front/back), resolution, constraints
- **Universal**: Works on all modern browsers
- **Secure**: HTTPS required (localhost exempt)

**Used For**:
```javascript
const stream = await navigator.mediaDevices.getUserMedia({
  video: { 
    facingMode: 'environment', // Back camera for better medicine scanning
    width: { ideal: 1280 },
    height: { ideal: 720 }
  }
});
videoRef.current.srcObject = stream;
```

**Why Not Use a Library**:
- react-webcam: 100KB+ for what we can do in 5 lines
- Webcam.js: Outdated, Flash-based legacy
- Native API sufficient and learning experience

---

### 14. **Canvas API**
**What**: Native browser API for image manipulation  
**Why**:
- **Capture frames**: Extract image from video stream
- **Convert formats**: Video → Canvas → JPEG Blob
- **No library**: Built into every browser
- **Fast**: Hardware-accelerated

**Used For**:
```javascript
// Capture video frame as image
const canvas = document.createElement('canvas');
canvas.width = 640;
canvas.height = 480;
const ctx = canvas.getContext('2d');
ctx.drawImage(videoRef.current, 0, 0, 640, 480);

// Convert to blob for upload
canvas.toBlob(blob => {
  const formData = new FormData();
  formData.append('medicineImage', blob, 'medicine.jpg');
  uploadImage(formData);
}, 'image/jpeg', 0.8); // 80% quality, smaller file
```

---

### 15. **Web Speech API**

#### **SpeechRecognition** (Voice Input)
**What**: Browser API for speech-to-text  
**Why**:
- **No cloud service**: Works offline (after initial download)
- **Free**: No API costs
- **Continuous**: Real-time transcription
- **Multiple languages**: English, Tamil, Hindi, etc.

**Used For**:
```javascript
const recognition = new webkitSpeechRecognition();
recognition.continuous = true; // Keep listening
recognition.interimResults = false; // Only final results
recognition.lang = 'en-US';

recognition.onresult = (event) => {
  const transcript = event.results[event.results.length - 1][0].transcript;
  sendToAI(transcript);
};

recognition.start();
```

#### **SpeechSynthesis** (Text-to-Speech)
**What**: Browser API for voice output  
**Why**:
- **No cloud service**: Built into browser
- **Free**: No API costs
- **Natural voices**: Multiple voice options
- **Control**: Speed, pitch, volume adjustable

**Used For**:
```javascript
const speak = (text) => {
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  utterance.voice = voices.find(v => v.name.includes('Female')) || voices[0];
  utterance.rate = 0.9; // Slightly slower for clarity
  window.speechSynthesis.speak(utterance);
};
```

**Why Not Use AWS Polly / Google TTS**:
- Cost: Browser API is free
- Latency: No network delay
- Privacy: Voice data stays on device
- Simplicity: 5 lines vs API setup

---

### 16. **Local Storage**
**What**: Browser key-value storage  
**Why**:
- **Persistent**: Data survives page refresh
- **Fast**: Synchronous access
- **Simple API**: `localStorage.setItem()` / `getItem()`
- **Secure enough**: For JWT tokens (with HttpOnly alternative for production)

**Used For**:
```javascript
// Save JWT after login
localStorage.setItem('token', jwtToken);
localStorage.setItem('user', JSON.stringify(userData));

// Load on app start
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user'));
```

---

## 🛠️ Development Tools

### 17. **Git**
**What**: Version control system  
**Why**:
- Track changes over time
- Revert bugs easily
- Collaborate with team
- Industry standard

---

### 18. **VS Code**
**What**: Code editor  
**Why**:
- React/Node.js extensions
- Integrated terminal
- Git integration
- IntelliSense autocomplete

---

### 19. **Postman** (Optional)
**What**: API testing tool  
**Why**:
- Test backend endpoints without frontend
- Save request collections
- Environment variables for development/production

---

## 📦 Package.json Dependencies

### Backend (backend/package.json)
```json
{
  "dependencies": {
    "express": "^5.0.0",        // Web framework
    "mongoose": "^8.0.0",       // MongoDB ODM
    "groq-sdk": "^0.7.0",       // AI integration
    "jsonwebtoken": "^9.0.0",   // Authentication
    "bcryptjs": "^2.4.3",       // Password hashing
    "multer": "^1.4.5",         // File uploads
    "cors": "^2.8.5",           // Cross-origin requests
    "dotenv": "^16.0.0"         // Environment variables
  }
}
```

### Frontend (frontend/package.json)
```json
{
  "dependencies": {
    "react": "^18.2.0",         // UI library
    "react-dom": "^18.2.0",     // React renderer
    "axios": "^1.6.0"           // HTTP client
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.2.0",  // Vite React plugin
    "vite": "^5.4.21",                 // Build tool
    "tailwindcss": "^3.4.0",           // CSS framework
    "postcss": "^8.4.0",               // CSS processing
    "autoprefixer": "^10.4.0"          // Browser prefixes
  }
}
```

---

## 🔍 Why No TypeScript?

**Considered**: Yes  
**Decision**: Stick with JavaScript  

**Reasons**:
- **Learning curve**: JavaScript easier for quick development
- **Prototype speed**: No type definitions needed
- **Small team**: Type safety less critical
- **React supports both**: Can add later if needed

**When to add TypeScript**:
- Team grows beyond 3 people
- Codebase exceeds 10,000 lines
- Multiple developers touching same files
- Production app with strict requirements

---

## 🎯 Technology Choices Summary

| Need | Choice | Why Not Alternative |
|------|--------|---------------------|
| **Backend Framework** | Express | Nest.js too complex, Fastify smaller ecosystem |
| **Database** | MongoDB | PostgreSQL rigid schema, Firebase vendor lock-in |
| **AI Platform** | Groq | OpenAI slower, Claude no vision yet |
| **Frontend Framework** | React | Vue smaller community, Angular too heavy |
| **Build Tool** | Vite | Create React App outdated, Webpack slow |
| **Styling** | Tailwind | Bootstrap opinionated, Material-UI heavy |
| **Camera** | Native API | react-webcam unnecessary dependency |
| **Voice** | Web Speech API | AWS Polly costly, Google TTS complex setup |
| **Auth** | JWT | Sessions don't scale, OAuth overkill |
| **File Upload** | Multer | express-fileupload less popular |

---

## 🚀 Performance Characteristics

| Technology | Metric | Value |
|-----------|--------|-------|
| **Groq AI** | Response time | 250+ tokens/second |
| **Vite** | Dev server start | <1 second |
| **React** | Render | 60 FPS updates |
| **MongoDB** | Query time | <50ms (indexed) |
| **Express** | Request handling | 1000+ req/sec |
| **Tailwind** | CSS size (prod) | ~10KB (purged) |

---

## 📚 Learning Resources

### Official Docs
- React: https://react.dev
- Express: https://expressjs.com
- MongoDB: https://www.mongodb.com/docs
- Groq: https://console.groq.com/docs
- MDN (Browser APIs): https://developer.mozilla.org

### Why These Were Chosen
Every technology in MediBridge was selected based on:
1. **Performance**: Fast enough for real-time AI
2. **Simplicity**: Easy to learn and maintain
3. **Community**: Large ecosystem for support
4. **Free Tier**: Development without costs
5. **Future-Proof**: Actively maintained, growing adoption

---

**Last Updated**: February 24, 2026  
**Total Technologies**: 19 (8 backend, 7 frontend, 4 browser APIs)  
**Total npm Packages**: 16  
**Bundle Size (Frontend)**: ~200KB gzipped  
**Setup Time**: 5 minutes with credentials
