import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, signInAnonymously, Auth, User as FirebaseUser, onAuthStateChanged, setPersistence, browserLocalPersistence } from "firebase/auth";
import { getFirestore, collection, getDocs, query, orderBy, limit, Firestore, Timestamp, doc, setDoc, getDoc } from "firebase/firestore";
import { OnlineScoreEntry } from '../types';

export interface FirebaseDebugInfo {
  isConfigured: boolean;
  initialized: boolean;
  authUid: string | null;
  authError: string | null;
  dbError: string | null;
  lastWriteStatus: string | null;
  lastWriteTime: number | null;
}

export type User = FirebaseUser;

class FirebaseService {
  public currentUser: User | null = null;
  public app: FirebaseApp;
  public auth: Auth;
  public db: Firestore;
  
  public debugInfo: FirebaseDebugInfo = {
    isConfigured: false,
    initialized: false,
    authUid: null,
    authError: null,
    dbError: null,
    lastWriteStatus: null,
    lastWriteTime: null
  };

  constructor() {
    // Direct configuration using provided credentials
    const firebaseConfig = {
      apiKey: "AIzaSyDveihtNwG9EIkimu8fzRelO_8PSuoOAMA",
      authDomain: "neon-polarity-rift-runner.firebaseapp.com",
      projectId: "neon-polarity-rift-runner",
      storageBucket: "neon-polarity-rift-runner.firebasestorage.app",
      messagingSenderId: "848127071606",
      appId: "1:848127071606:web:ef731f2826dfc2797d9657",
      measurementId: "G-S73R64HFJT"
    };

    // Singleton pattern: Use existing app if already initialized (handles HMR safely)
    this.app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    
    // Initialize Auth
    // Use getAuth(this.app) which relies on strict version matching from importmap
    this.auth = getAuth(this.app);
    
    // Ensure persistence is set to LOCAL (best practice) and handle it asynchronously
    setPersistence(this.auth, browserLocalPersistence).catch(e => {
        console.warn("Auth Persistence Warning", e);
    });

    this.db = getFirestore(this.app);
    
    // Mark as configured immediately.
    this.debugInfo.isConfigured = true;
    this.debugInfo.initialized = true;

    console.log("Firebase Initialized Successfully", { 
        app: this.app.name, 
        auth: !!this.auth, 
        db: !!this.db 
    });

    onAuthStateChanged(this.auth, (user) => {
      this.currentUser = user;
      this.debugInfo.authUid = user ? user.uid : null;
      this.debugInfo.authError = null;
    });
  }

  get isConfigured(): boolean {
    return this.debugInfo.isConfigured;
  }

  async signInAnon(): Promise<User | null> {
    try {
        const credential = await signInAnonymously(this.auth);
        this.currentUser = credential.user;
        this.debugInfo.authUid = credential.user.uid;
        this.debugInfo.authError = null;
        return credential.user;
    } catch (e: any) {
        console.error("Auth Error", e);
        this.debugInfo.authError = e.message;
        return null;
    }
  }

  async submitScore(name: string, score: number): Promise<boolean> {
    // 1. Ensure Auth
    if (!this.currentUser) {
        console.log("[Firebase] User not signed in, attempting anon sign-in...");
        await this.signInAnon();
    }
    
    if (!this.currentUser) {
         const msg = "Must be signed in to submit score";
         console.error("[Firebase] " + msg);
         this.debugInfo.dbError = msg;
         return false;
    }

    const uid = this.currentUser.uid;
    const cleanName = (name || "Pilot").substring(0, 16);
    const cleanScore = Math.floor(score);

    // 2. Reference User Doc
    // Path: scores/{uid}
    const userScoreRef = doc(this.db, 'scores', uid);

    try {
        console.log(`[Firebase] Checking existing score at path: scores/${uid}`);
        
        // 3. Check High Score Logic
        const docSnap = await getDoc(userScoreRef);
        let existingScore = -1;

        if (docSnap.exists()) {
            const data = docSnap.data();
            existingScore = typeof data.score === 'number' ? data.score : -1;
        }

        if (cleanScore > existingScore) {
            const payload = {
                uid: uid,
                name: cleanName,
                score: cleanScore,
                createdAt: Timestamp.now()
            };

            // Debug Logging
            console.log("[Firebase] Writing Score Payload:", {
                path: `scores/${uid}`,
                payloadTypes: {
                    uid: typeof payload.uid,
                    name: typeof payload.name,
                    score: typeof payload.score,
                    createdAt: "Timestamp"
                },
                data: payload
            });

            // 4. Write (Set/Overwrite)
            await setDoc(userScoreRef, payload);
            
            this.debugInfo.lastWriteStatus = "Success (New High Score)";
            console.log("[Firebase] Write successful");
        } else {
            console.log(`[Firebase] New score (${cleanScore}) is not higher than existing (${existingScore}). Skipping write.`);
            this.debugInfo.lastWriteStatus = "Skipped (Not High Score)";
        }

        this.debugInfo.lastWriteTime = Date.now();
        this.debugInfo.dbError = null;
        return true;
    } catch (e: any) {
        console.error("Submit Score Error", e);
        this.debugInfo.dbError = e.message;
        this.debugInfo.lastWriteStatus = "Failed";
        this.debugInfo.lastWriteTime = Date.now();
        return false;
    }
  }

  async getGlobalScores(): Promise<OnlineScoreEntry[]> {
    // Ensure auth for consistency
    if (!this.currentUser) {
       await this.signInAnon();
    }

    try {
        const scoresRef = collection(this.db, 'scores');
        // Simple query: get top 10 scores
        const q = query(scoresRef, orderBy('score', 'desc'), limit(10));
        const snapshot = await getDocs(q);
        
        this.debugInfo.dbError = null;
        
        return snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                name: data.name || 'Unknown',
                score: data.score || 0,
                uid: data.uid || 'anon',
                createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString()
            } as OnlineScoreEntry;
        });
    } catch (e: any) {
        console.error("Get Scores Error", e);
        this.debugInfo.dbError = e.message;
        throw e;
    }
  }
}

export const firebaseService = new FirebaseService();