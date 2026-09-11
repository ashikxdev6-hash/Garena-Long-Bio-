import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  doc, 
  collection,
  onSnapshot, 
  setDoc, 
  deleteDoc,
  increment, 
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { useState, useEffect } from 'react';
import firebaseConfig from '../../firebase-applet-config.json';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');

/**
 * Hook for tracking and receiving real-time website visits and live online users from Firebase Firestore
 */
export function useRealtimeVisits() {
  const [totalVisits, setTotalVisits] = useState<number | null>(null);
  const [liveVisitors, setLiveVisitors] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let unsubscribeStats: (() => void) | undefined;
    let unsubscribeActive: (() => void) | undefined;
    let heartbeatTimer: NodeJS.Timeout | undefined;

    // Generate or retrieve persistent visitor ID for this session
    let visitorId = sessionStorage.getItem('ff_visitor_id');
    if (!visitorId) {
      visitorId = 'v_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36);
      sessionStorage.setItem('ff_visitor_id', visitorId);
    }

    const visitorDocRef = doc(db, 'active_visitors', visitorId);
    const statsDocRef = doc(db, 'site_stats', 'visits');

    try {
      // 1. Increment total visits once per session
      const sessionKey = 'ff_bio_session_counted';
      if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, 'true');
        setDoc(
          statsDocRef,
          {
            totalVisits: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch((err) => {
          console.warn('Could not record visit in Firestore:', err);
        });
      }

      // 2. Register current visitor in active_visitors collection
      const updateHeartbeat = () => {
        setDoc(
          visitorDocRef,
          {
            lastActive: serverTimestamp(),
            lastActiveLocal: Date.now(),
          },
          { merge: true }
        ).catch(() => {});
      };

      updateHeartbeat();
      heartbeatTimer = setInterval(updateHeartbeat, 25000); // 25s heartbeat

      // 3. Real-time listener for total visits from Firestore
      unsubscribeStats = onSnapshot(
        statsDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            setTotalVisits(typeof data.totalVisits === 'number' ? data.totalVisits : 1);
          } else {
            setTotalVisits(1);
            setDoc(statsDocRef, { totalVisits: 1, updatedAt: serverTimestamp() }).catch(() => {});
          }
          setLoading(false);
        },
        (error) => {
          console.warn('Real-time Firestore stats listener error:', error);
          setLoading(false);
        }
      );

      // 4. Real-time listener for active visitors
      unsubscribeActive = onSnapshot(
        collection(db, 'active_visitors'),
        (snapshot) => {
          const now = Date.now();
          // Filter visitors active within the last 60 seconds
          let activeCount = 0;
          snapshot.forEach((d) => {
            const data = d.data();
            let lastActiveMs = data.lastActiveLocal;
            if (!lastActiveMs && data.lastActive instanceof Timestamp) {
              lastActiveMs = data.lastActive.toMillis();
            }
            if (lastActiveMs && now - lastActiveMs < 65000) {
              activeCount++;
            } else if (!lastActiveMs) {
              activeCount++;
            }
          });
          setLiveVisitors(Math.max(1, activeCount));
        },
        (error) => {
          console.warn('Real-time Firestore active visitors error:', error);
        }
      );
    } catch (e) {
      console.warn('Firebase init error:', e);
      setLoading(false);
    }

    const cleanup = () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (unsubscribeStats) unsubscribeStats();
      if (unsubscribeActive) unsubscribeActive();
      // Remove active visitor doc on exit
      deleteDoc(visitorDocRef).catch(() => {});
    };

    window.addEventListener('beforeunload', cleanup);

    return () => {
      window.removeEventListener('beforeunload', cleanup);
      cleanup();
    };
  }, []);

  return { totalVisits, liveVisitors, loading };
}
