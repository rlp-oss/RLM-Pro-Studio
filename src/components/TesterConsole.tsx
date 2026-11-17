import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Users, 
  Plus, 
  Mail, 
  Shield, 
  Check, 
  X, 
  RefreshCw, 
  Send, 
  Sparkles, 
  Key, 
  DollarSign, 
  Database, 
  Settings, 
  HelpCircle, 
  MessageSquare, 
  AlertCircle, 
  CheckCircle2,
  Lock,
  Globe,
  Radio,
  Layers,
  Code,
  Activity,
  Volume2,
  Play,
  Terminal,
  Info,
  Search,
  Trash2,
  FileText
} from 'lucide-react';
import { db, auth, checkIsQuotaExceeded, markQuotaExceeded } from '../services/firebaseService';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where } from 'firebase/firestore';
import { SUBSCRIPTION_TIERS, SubscriptionTierId, CREDIT_PACKS } from '../config/subscriptionTiers';
import type { ContributorRole } from '../lib/humanSdk';
import {
  registerOmegaContributor,
  resetOmegaContributorSession,
  DEFAULT_COVENANT_CORRIDOR,
  DEFAULT_OMEGA_HUB_URL,
  HUMAN_SDK_VERSION,
  RLM_FLEET_META
} from '../lib/humanSdk';

export interface Tester {
  id: string;
  name: string;
  email: string;
  role?: ContributorRole;
  corridor?: string;
  app_access_list: string[]; // e.g. ['ShareShop Pro', 'RLM Pro Studio']
  current_subscription_status: 'active' | 'past_due' | 'trialing' | 'canceled';
  subscription_tier: SubscriptionTierId;
  createdAt: string;
}

export interface TesterFeedback {
  id: string;
  testerName: string;
  testerEmail: string;
  app: 'RLM Pro Studio' | 'ShareShop Pro';
  category: 'bug' | 'feature' | 'praise' | 'other';
  message: string;
  rating: number;
  timestamp: string;
  replied?: boolean;
}

const INITIAL_TESTERS: Tester[] = [
  {
    id: 't-1',
    name: 'Sarah Connor',
    email: 'sarah.c@skyline.io',
    app_access_list: ['RLM Pro Studio', 'ShareShop Pro'],
    current_subscription_status: 'active',
    subscription_tier: 'pro',
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: 't-2',
    name: 'John Miller',
    email: 'john.m@vocaltech.net',
    app_access_list: ['RLM Pro Studio'],
    current_subscription_status: 'trialing',
    subscription_tier: 'creator',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: 't-3',
    name: 'Elena Rostova',
    email: 'elena.ros@soundwave.org',
    app_access_list: ['ShareShop Pro'],
    current_subscription_status: 'past_due',
    subscription_tier: 'pro',
    createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: 't-4',
    name: 'Marcus Vance',
    email: 'mvance@lyriafans.com',
    app_access_list: ['RLM Pro Studio', 'ShareShop Pro'],
    current_subscription_status: 'canceled',
    subscription_tier: 'producer',
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  }
];

const INITIAL_FEEDBACK: TesterFeedback[] = [
  {
    id: 'fb-1',
    testerName: 'Sarah Connor',
    testerEmail: 'sarah.c@skyline.io',
    app: 'RLM Pro Studio',
    category: 'feature',
    message: 'The custom singing model works perfectly with high-register analysis! Could we get an option to export the vocals as dry stems instead of just the combined mix?',
    rating: 5,
    timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: 'fb-2',
    testerName: 'John Miller',
    testerEmail: 'john.m@vocaltech.net',
    app: 'RLM Pro Studio',
    category: 'bug',
    message: 'Encountered a slight delay when extracting backing track waveforms on tracks over 5 minutes. The synthesis still compiles, but an indicator bar would be helpful.',
    rating: 4,
    timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()
  },
  {
    id: 'fb-3',
    testerName: 'Elena Rostova',
    testerEmail: 'elena.ros@soundwave.org',
    app: 'ShareShop Pro',
    category: 'praise',
    message: 'The integration interface is super intuitive. Omega App Gateway handoffs make it seamless to test checkouts across the ecosystem.',
    rating: 5,
    timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  }
];

export const TesterConsole: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  // State
  const [testers, setTesters] = useState<Tester[]>(() => {
    const saved = localStorage.getItem('crm_beta_testers');
    return saved ? JSON.parse(saved) : INITIAL_TESTERS;
  });
  const [feedbackList, setFeedbackList] = useState<TesterFeedback[]>(() => {
    const saved = localStorage.getItem('crm_tester_feedback');
    return saved ? JSON.parse(saved) : INITIAL_FEEDBACK;
  });

  const [activeSubTab, setActiveSubTab] = useState<'directory' | 'feedback' | 'ready-to-sell'>('directory');

  // Onboarding Form States
  const [newTesterName, setNewTesterName] = useState('');
  const [newTesterEmail, setNewTesterEmail] = useState('');
  const [newContributorRole, setNewContributorRole] = useState<ContributorRole>('Developer');
  const [newTesterApps, setNewTesterApps] = useState<string[]>(['RLM Pro Studio']);
  const [newTesterStatus, setNewTesterStatus] = useState<'active' | 'past_due' | 'trialing' | 'canceled'>('active');
  const [newTesterTier, setNewTesterTier] = useState<SubscriptionTierId>('creator');
  const [emailPreview, setEmailPreview] = useState<string | null>(null);
  
  // Omega App Gateway Modal States for Checkout Handoff Simulation
  const [omegaModalTester, setOmegaModalTester] = useState<Tester | null>(null);
  const [omegaModalTier, setOmegaModalTier] = useState<SubscriptionTierId>('pro');
  
  // Webhook payload simulator state
  const [selectedWebhookType, setSelectedWebhookType] = useState<'omega.payment.completed' | 'omega.subscription.updated' | 'omega.payment.renewed' | 'omega.payment.failed'>('omega.payment.completed');
  const [webhookSimulatorTesterId, setWebhookSimulatorTesterId] = useState<string>('');
  const [codeExportTab, setCodeExportTab] = useState<'node-server' | 'react-client'>('node-server');

  // Sandbox Control Log
  const [actionLogs, setActionLogs] = useState<string[]>([]);
  const [isSimulating, setIsSimulating] = useState<string | null>(null);

  // Broadcast States
  const [broadcastApp, setBroadcastApp] = useState<string>('All');
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastResult, setBroadcastResult] = useState<{ success: boolean; count: number; log: string } | null>(null);

  // Quick feedback reply states
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [repliedStatus, setRepliedStatus] = useState<Record<string, boolean>>({});

  // Firestore Sync Indicator
  const [usingFirestore, setUsingFirestore] = useState(false);

  // Save to localStorage when changed (fallback)
  useEffect(() => {
    localStorage.setItem('crm_beta_testers', JSON.stringify(testers));
  }, [testers]);

  useEffect(() => {
    localStorage.setItem('crm_tester_feedback', JSON.stringify(feedbackList));
  }, [feedbackList]);

  const getScopedTestersQuery = () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return null;
    const isBootstrapAdmin = currentUser.email === 'codygermain032@gmail.com' && currentUser.emailVerified;
    return isBootstrapAdmin
      ? collection(db, 'testers')
      : query(collection(db, 'testers'), where('ownerUid', '==', currentUser.uid));
  };

  useEffect(() => {
    if (checkIsQuotaExceeded() || !auth.currentUser) {
      setUsingFirestore(false);
      return;
    }
    let unsubscribe: (() => void) | null = null;
    try {
      const testersQuery = getScopedTestersQuery();
      if (!testersQuery) {
        setUsingFirestore(false);
        return;
      }

      unsubscribe = onSnapshot(testersQuery, 
        (snapshot) => {
          if (!snapshot.empty) {
            const data = snapshot.docs.map(d => ({ id: d.id, ...(d.data() as Record<string, any>) } as Tester));
            setTesters(data);
            setUsingFirestore(true);
          }
        }, 
        () => {
          markQuotaExceeded();
          setUsingFirestore(false);
          if (unsubscribe) {
            try { unsubscribe(); } catch {}
          }
        }
      );
      return () => { if (unsubscribe) unsubscribe(); };
    } catch {
      markQuotaExceeded();
      setUsingFirestore(false);
    }
  }, []);

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setActionLogs(prev => [`[${timestamp}] ${message}`, ...prev].slice(0, 30));
  };

  // Onboard Contributor / Tester via Omega Hub (/api/v1/register-contributor -> contributors collection)
  const handleOnboardTester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTesterName.trim() || !newTesterEmail.trim()) {
      addLog('⚠️ Onboarding validation notice: Display name and email are required.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newTesterEmail)) {
      addLog('⚠️ Onboarding validation notice: Please enter a valid email address.');
      return;
    }

    const duplicate = testers.find(t => t.email.toLowerCase() === newTesterEmail.toLowerCase());
    if (duplicate) {
      addLog(`⚠️ Contributor "${newTesterEmail}" is already registered in the directory.`);
      return;
    }

    setIsSimulating('onboard');
    addLog(`Onboarding contributor "${newTesterName}" (${newContributorRole}) to Omega Hub...`);

    try {
      const omegaBase = (import.meta.env.VITE_OMEGA_APP_URL || DEFAULT_OMEGA_HUB_URL).replace(/\/+$/, '');
      addLog(`POST -> ${omegaBase}/api/v1/register-contributor { collection: "contributors", role: "${newContributorRole}", corridor: "${DEFAULT_COVENANT_CORRIDOR}" }`);

      const regResult = await registerOmegaContributor({
        displayName: newTesterName.trim(),
        email: newTesterEmail.trim(),
        role: newContributorRole,
        corridor: DEFAULT_COVENANT_CORRIDOR,
        sovereignRail: 'ISO 20022 Direct-Rail (canada-rtr)'
      });

      const newId = regResult.contributorId || ('contrib-' + Math.random().toString(36).substring(7));
      const newTester: Tester = {
        id: newId,
        name: newTesterName.trim(),
        email: newTesterEmail.trim(),
        role: newContributorRole,
        corridor: DEFAULT_COVENANT_CORRIDOR,
        app_access_list: newTesterApps,
        current_subscription_status: newTesterStatus,
        subscription_tier: newTesterTier,
        createdAt: new Date().toISOString()
      };

      if (usingFirestore && !checkIsQuotaExceeded() && auth.currentUser) {
        try {
          await addDoc(collection(db, 'testers'), {
            ownerUid: auth.currentUser.uid,
            name: newTester.name,
            email: newTester.email,
            role: newTester.role,
            corridor: newTester.corridor,
            app_access_list: newTester.app_access_list,
            current_subscription_status: newTester.current_subscription_status,
            subscription_tier: newTester.subscription_tier,
            createdAt: newTester.createdAt
          });
          addLog(`✓ Synced contributor record to Firestore ('testers') & Omega 'contributors' collection (${newId}).`);
        } catch {
          markQuotaExceeded();
          setUsingFirestore(false);
          setTesters(prev => [newTester, ...prev]);
        }
      } else {
        setTesters(prev => [newTester, ...prev]);
      }

      addLog(`✓ Registered contributor ${newId} [role: ${newContributorRole}, collection: "${regResult.collection}"].`);

      const tierConfig = SUBSCRIPTION_TIERS[newTesterTier] || SUBSCRIPTION_TIERS['creator'];
      const emailBody = `
Subject: Welcome to RLM Pro Studio (${RLM_FLEET_META.code}) — H.U.M.A.N. Fleet Contributor!

Hello ${newTesterName},

Your contributor profile has been registered in the Omega Hub 'contributors' collection:
• Contributor ID: ${newId}
• Humanitarian / Fleet Role: ${newContributorRole}
• Aid Corridor: ${DEFAULT_COVENANT_CORRIDOR}
• Fleet Entitlements: ${newTesterApps.join(', ')}
• Plan: ${tierConfig.name.toUpperCase()} ($${tierConfig.priceMonthly.toFixed(2)}/mo) · Status: ${newTesterStatus.toUpperCase()}

Omega Hub: ${omegaBase}
Cleanroom SDK: ${HUMAN_SDK_VERSION}
      `;
      setEmailPreview(emailBody);

      setNewTesterName('');
      setNewTesterEmail('');
      addLog(`🎉 Contributor onboarding complete for ${newTester.email}.`);
    } catch (err: any) {
      addLog(`❌ Error onboarding contributor: ${err.message || 'Server timeout'}`);
    } finally {
      setIsSimulating(null);
    }
  };

  // Toggle App Access directly
  const handleToggleAppAccess = async (testerId: string, app: string) => {
    addLog(`Initiating app access authorization toggle for tester ${testerId}...`);
    
    const targetTester = testers.find(t => t.id === testerId);
    if (!targetTester) return;

    const hasAccess = targetTester.app_access_list.includes(app);
    const updatedApps = hasAccess 
      ? targetTester.app_access_list.filter(a => a !== app)
      : [...targetTester.app_access_list, app];

    try {
      addLog(`PUT -> /api/testers/${testerId}/permissions { app_access_list: ${JSON.stringify(updatedApps)} }`);
      await new Promise(resolve => setTimeout(resolve, 400));

      // Update Firestore or local state
      const testersQ = getScopedTestersQuery();
      if (usingFirestore && !checkIsQuotaExceeded() && testersQ) {
        try {
          const snapshot = await getDocs(testersQ);
          const matchedDoc = snapshot.docs.find(d => d.id === testerId || d.data().email === targetTester.email);
          if (matchedDoc) {
            await updateDoc(doc(db, 'testers', matchedDoc.id), {
              app_access_list: updatedApps
            });
          }
        } catch (fErr) {
          markQuotaExceeded();
          setUsingFirestore(false);
        }
      }

      setTesters(prev => prev.map(t => t.id === testerId ? { ...t, app_access_list: updatedApps } : t));
      addLog(`✓ Updated access rights for ${targetTester.name}: [${updatedApps.join(', ') || 'No Apps'}]`);
    } catch (err: any) {
      addLog(`❌ Error toggling app access: ${err.message}`);
    }
  };

  // Update subscription tier directly
  const handleUpdateSubscriptionTier = async (testerId: string, tier: SubscriptionTierId) => {
    addLog(`Initiating subscription tier modification for tester ${testerId} to ${tier.toUpperCase()}...`);
    const tester = testers.find(t => t.id === testerId);
    if (!tester) return;

    try {
      addLog(`PUT -> /api/testers/${testerId}/subscription-tier { subscription_tier: "${tier}" }`);
      await new Promise(resolve => setTimeout(resolve, 400));

      const testersQ = getScopedTestersQuery();
      if (usingFirestore && !checkIsQuotaExceeded() && testersQ) {
        try {
          const snapshot = await getDocs(testersQ);
          const matchedDoc = snapshot.docs.find(d => d.id === testerId || d.data().email === tester.email);
          if (matchedDoc) {
            await updateDoc(doc(db, 'testers', matchedDoc.id), {
              subscription_tier: tier
            });
          }
        } catch (fErr) {
          markQuotaExceeded();
          setUsingFirestore(false);
        }
      }

      setTesters(prev => prev.map(t => t.id === testerId ? { ...t, subscription_tier: tier } : t));
      addLog(`✓ Updated ${tester.name} subscription tier to ${tier.toUpperCase()}.`);
    } catch (err: any) {
      addLog(`❌ Error updating subscription tier: ${err.message}`);
    }
  };

  // Reset Omega Contributor Session State (POST ${OMEGA_APP_URL}/api/omega/contributors/:id/reset)
  const handleResetOmegaGateway = async (testerId: string) => {
    const tester = testers.find(t => t.id === testerId);
    if (!tester) return;

    setIsSimulating(`omega-${testerId}`);
    const omegaBase = (import.meta.env.VITE_OMEGA_APP_URL || DEFAULT_OMEGA_HUB_URL).replace(/\/+$/, '');
    addLog(`POST -> ${omegaBase}/api/omega/contributors/${encodeURIComponent(testerId)}/reset { email: "${tester.email}" }`);

    try {
      const resetRes = await resetOmegaContributorSession(testerId, tester.email);
      addLog(`Omega Contributor Session Reset: status="${resetRes.status}" [contributorId: ${resetRes.contributorId}]`);

      const updatedStatus = 'trialing';
      const testersQ = getScopedTestersQuery();
      if (usingFirestore && !checkIsQuotaExceeded() && testersQ) {
        try {
          const snapshot = await getDocs(testersQ);
          const matchedDoc = snapshot.docs.find(d => d.id === testerId || d.data().email === tester.email);
          if (matchedDoc) {
            await updateDoc(doc(db, 'testers', matchedDoc.id), {
              current_subscription_status: updatedStatus
            });
          }
        } catch {
          markQuotaExceeded();
          setUsingFirestore(false);
        }
      }

      setTesters(prev => prev.map(t => t.id === testerId ? { ...t, current_subscription_status: updatedStatus } : t));
      addLog(`✓ Omega contributor session reset completed. Subscription status: TRIALING.`);
    } catch (err: any) {
      addLog(`❌ Omega contributor reset error: ${err.message || 'Connection refused'}`);
    } finally {
      setIsSimulating(null);
    }
  };

  // Simulate Omega App Payment Gateway Checkout with full webhook sequence
  const handleSimulateOmegaCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!omegaModalTester) return;
    
    setIsSimulating('omega-checkout');
    addLog(`Initiating Omega App Gateway session for: ${omegaModalTester.name} (${omegaModalTester.email})...`);
    
    try {
      addLog(`POST -> /api/omega/create-gateway-session { email: "${omegaModalTester.email}", tier: "${omegaModalTier}" }`);
      await new Promise(resolve => setTimeout(resolve, 600));
      
      const sessionID = `omega_sess_${Math.random().toString(36).substring(4).toUpperCase()}`;
      const entitlementID = `omega_ent_${Math.random().toString(36).substring(4).toUpperCase()}`;
      
      addLog(`Omega Gateway response: gateway.session.created [id: ${sessionID}]`);
      addLog(`Omega App main-site payment handoff verified...`);
      await new Promise(resolve => setTimeout(resolve, 400));
      
      addLog(`Omega Webhook Event: omega.payment.completed [session_id: ${sessionID}]`);
      await new Promise(resolve => setTimeout(resolve, 350));
      
      const paidAmount = SUBSCRIPTION_TIERS[omegaModalTier]?.priceMonthly ? `$${SUBSCRIPTION_TIERS[omegaModalTier].priceMonthly.toFixed(2)}` : '$0.00';
      addLog(`Omega Webhook Event: omega.subscription.activated [id: ${entitlementID}, plan: "${omegaModalTier.toUpperCase()}", amount: ${paidAmount}, status: "active"]`);
      
      const testersQ = getScopedTestersQuery();
      if (usingFirestore && !checkIsQuotaExceeded() && testersQ) {
        try {
          const snapshot = await getDocs(testersQ);
          const matchedDoc = snapshot.docs.find(d => d.id === omegaModalTester.id || d.data().email === omegaModalTester.email);
          if (matchedDoc) {
            await updateDoc(doc(db, 'testers', matchedDoc.id), {
              current_subscription_status: 'active',
              subscription_tier: omegaModalTier
            });
          }
        } catch (fErr) {
          markQuotaExceeded();
          setUsingFirestore(false);
        }
      }
      
      setTesters(prev => prev.map(t => t.id === omegaModalTester.id ? { 
        ...t, 
        current_subscription_status: 'active', 
        subscription_tier: omegaModalTier 
      } : t));

      try {
        localStorage.setItem('lyria_user_tier', omegaModalTier);
        const bonusCr = omegaModalTier === 'producer' ? 100 : omegaModalTier === 'pro' ? 50 : 25;
        window.dispatchEvent(new CustomEvent('rlm_subscription_updated', {
          detail: {
            tier: omegaModalTier,
            addedCredits: bonusCr,
            toast: {
              title: `🎉 Omega Gateway: Upgraded to ${SUBSCRIPTION_TIERS[omegaModalTier]?.name || omegaModalTier.toUpperCase()}!`,
              message: `Omega App Gateway verified. +${bonusCr} Bonus Song Credits and ${SUBSCRIPTION_TIERS[omegaModalTier]?.dailyGenerationLimit || 500} daily generations activated.`
            }
          }
        }));
      } catch (e) {
        console.warn('Failed to dispatch rlm_subscription_updated:', e);
      }
      
      addLog(`🎉 Omega Gateway checkout complete! Subscriber ${omegaModalTester.name} upgraded to ${omegaModalTier.toUpperCase()} (Status: ACTIVE).`);
      setOmegaModalTester(null);
    } catch (err: any) {
      addLog(`❌ Omega Gateway simulation error: ${err.message}`);
    } finally {
      setIsSimulating(null);
    }
  };

  // Dispatch a simulated Omega App Gateway Webhook payload
  const handleDispatchSimulatedWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetTester = testers.find(t => t.id === webhookSimulatorTesterId || t.email === webhookSimulatorTesterId);
    if (!targetTester) {
      alert("Please select a target tester to dispatch the webhook simulation for.");
      return;
    }

    setIsSimulating('webhook-dispatch');
    addLog(`Omega Gateway Webhook Node: Preparing x-omega-signature HMAC verification...`);
    await new Promise(resolve => setTimeout(resolve, 300));

    try {
      const eventId = `omega_evt_${Math.random().toString(36).substring(4)}`;
      
      addLog(`POST -> /api/omega/webhook { type: "${selectedWebhookType}", id: "${eventId}" }`);
      await new Promise(resolve => setTimeout(resolve, 600));

      let updatedStatus: 'active' | 'past_due' | 'trialing' | 'canceled' = targetTester.current_subscription_status;
      let logMsg = '';

      if (selectedWebhookType === 'omega.payment.completed') {
        updatedStatus = 'active';
        logMsg = `✓ omega.webhook: Payment verified on Omega main site. Status: ACTIVE. App access granted.`;
      } else if (selectedWebhookType === 'omega.subscription.updated') {
        updatedStatus = 'trialing';
        logMsg = `✓ omega.webhook: Subscription state updated successfully to TRIALING.`;
      } else if (selectedWebhookType === 'omega.payment.renewed') {
        updatedStatus = 'active';
        logMsg = `✓ omega.webhook: Renewal confirmed via Omega App Gateway. Subscription prolonged.`;
      } else if (selectedWebhookType === 'omega.payment.failed') {
        updatedStatus = 'past_due';
        logMsg = `⚠️ omega.webhook: Payment failed on Omega main site. Status switched to PAST_DUE.`;
      }

      const testersQ = getScopedTestersQuery();
      if (usingFirestore && !checkIsQuotaExceeded() && testersQ) {
        try {
          const snapshot = await getDocs(testersQ);
          const matchedDoc = snapshot.docs.find(d => d.id === targetTester.id || d.data().email === targetTester.email);
          if (matchedDoc) {
            await updateDoc(doc(db, 'testers', matchedDoc.id), {
              current_subscription_status: updatedStatus
            });
          }
        } catch (fErr) {
          markQuotaExceeded();
          setUsingFirestore(false);
        }
      }

      setTesters(prev => prev.map(t => t.id === targetTester.id ? { ...t, current_subscription_status: updatedStatus } : t));
      addLog(`Omega Gateway: Event ${selectedWebhookType} processed successfully.`);
      addLog(logMsg);
    } catch (err: any) {
      addLog(`❌ Webhook simulation failed: ${err.message}`);
    } finally {
      setIsSimulating(null);
    }
  };

  // Broadcast messaging to specific app's testers
  const handleBroadcastMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastSubject.trim() || !broadcastMessage.trim()) {
      alert('Please enter a subject and message body to broadcast.');
      return;
    }

    setIsSimulating('broadcast');
    addLog(`Pre-processing broadcast payload...`);

    // Filter testers
    const targetTesters = testers.filter(t => 
      broadcastApp === 'All' || t.app_access_list.includes(broadcastApp)
    );

    if (targetTesters.length === 0) {
      alert(`No testers are currently assigned to access the app "${broadcastApp}".`);
      setIsSimulating(null);
      return;
    }

    try {
      addLog(`POST -> /api/broadcast/send { app: "${broadcastApp}", subject: "${broadcastSubject}" }`);
      addLog(`Processing mail queue for ${targetTesters.length} active beta accounts...`);

      // Simulate sending emails sequentially
      for (let i = 0; i < targetTesters.length; i++) {
        await new Promise(resolve => setTimeout(resolve, 300));
        addLog(`  -> Dispatched webhook package to: ${targetTesters[i].email} (Status: 200 OK)`);
      }

      setBroadcastResult({
        success: true,
        count: targetTesters.length,
        log: `Dispatched "${broadcastSubject}" successfully to ${targetTesters.length} active testers.`
      });

      setBroadcastSubject('');
      setBroadcastMessage('');
      addLog(`✓ Broadcast fully executed. Outbox queue cleared.`);
    } catch (err: any) {
      addLog(`❌ Broadcast failed: ${err.message}`);
    } finally {
      setIsSimulating(null);
    }
  };

  // Reply to Feedback
  const handleReplyFeedback = (feedbackId: string) => {
    const text = replyText[feedbackId];
    if (!text || !text.trim()) return;

    addLog(`Sending support reply to tester for feedback ref: ${feedbackId}...`);
    setRepliedStatus(prev => ({ ...prev, [feedbackId]: true }));
    
    // Simulate axios call
    // axios.post(`/api/feedback/${feedbackId}/reply`, { replyText: text })

    addLog(`✓ Response transmitted to developer feedback portal & tester notified.`);
  };

  // Delete tester
  const handleDeleteTester = async (testerId: string) => {
    if (!window.confirm("Are you sure you want to remove this tester?")) return;
    addLog(`Removing tester ${testerId} from beta registry...`);
    
    try {
      const testersQ = getScopedTestersQuery();
      if (usingFirestore && !checkIsQuotaExceeded() && testersQ) {
        try {
          const snapshot = await getDocs(testersQ);
          const matchedDoc = snapshot.docs.find(d => d.id === testerId);
          if (matchedDoc) {
            await deleteDoc(doc(db, 'testers', matchedDoc.id));
          }
        } catch (fErr) {
          markQuotaExceeded();
          setUsingFirestore(false);
        }
      }
      setTesters(prev => prev.filter(t => t.id !== testerId));
      addLog(`✓ Tester removed successfully.`);
    } catch (e: any) {
      addLog(`❌ Error deleting tester: ${e.message}`);
    }
  };

  return (
    <div className="bg-slate-900 text-slate-100 min-h-screen rounded-[40px] border border-slate-800 shadow-2xl p-6 md:p-10 space-y-8 animate-in fade-in duration-500 overflow-hidden relative">
      
      {/* Decorative Neon Blurs */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-10 w-80 h-80 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6 relative z-10">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 bg-blue-500/10 border border-blue-500/30 rounded-lg text-[10px] font-bold text-blue-400 uppercase tracking-widest">
              CRM Developer Core
            </span>
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] text-slate-400 font-medium font-mono">
              {usingFirestore ? 'Google Firestore Connected' : 'Local Sandbox Node Active'}
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2.5">
            <Users className="w-8 h-8 text-blue-400" />
            Beta Onboarding & Communication Console
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Provision Sandbox user accounts, manage application access entitlements for RLM Pro Studio & ShareShop Pro, broadcast service notifications, and view real-time tester metrics.
          </p>
        </div>

        <button
          onClick={onClose}
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-widest rounded-2xl transition-all cursor-pointer border border-slate-700 hover:border-slate-600 flex items-center gap-2 self-start md:self-center"
        >
          <X className="w-4 h-4 text-rose-400" />
          Close Console
        </button>
      </div>

      {/* Main Tabs */}
      <div className="flex border-b border-slate-800 pb-1 gap-6 overflow-x-auto relative z-10">
        <button
          onClick={() => setActiveSubTab('directory')}
          className={`text-xs font-bold uppercase tracking-widest pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'directory' 
              ? 'border-blue-500 text-blue-400 font-extrabold' 
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          Tester Directory ({testers.length})
        </button>
        <button
          onClick={() => setActiveSubTab('feedback')}
          className={`text-xs font-bold uppercase tracking-widest pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'feedback' 
              ? 'border-rose-500 text-rose-400 font-extrabold' 
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Feedback Portal ({feedbackList.length})
        </button>
        <button
          onClick={() => setActiveSubTab('ready-to-sell')}
          className={`text-xs font-bold uppercase tracking-widest pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'ready-to-sell' 
              ? 'border-emerald-500 text-emerald-400 font-extrabold' 
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Ready to Sell Checklist
        </button>
      </div>

      {/* View Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 relative z-10">
        
        {/* Left Column (2 Cols) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* 1. DIRECTORY VIEW */}
          {activeSubTab === 'directory' && (
            <div className="space-y-6">
              
              {/* Onboard Tester Form */}
              <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-[32px] space-y-6">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
                    <Plus className="w-5 h-5 text-blue-400" />
                    Onboard a New Beta Tester
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Adds user to registry database and automatically triggers the welcoming sandbox email guidelines.
                  </p>
                </div>

                <form onSubmit={handleOnboardTester} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Tester Name *</label>
                    <input 
                      type="text" 
                      value={newTesterName}
                      onChange={(e) => setNewTesterName(e.target.value)}
                      placeholder="Jane Doe"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Email Address *</label>
                    <input 
                      type="email" 
                      value={newTesterEmail}
                      onChange={(e) => setNewTesterEmail(e.target.value)}
                      placeholder="jane.doe@sandbox.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">App Entitlements</label>
                    <div className="flex flex-wrap gap-4 pt-1.5">
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input 
                          type="checkbox"
                          checked={newTesterApps.includes('RLM Pro Studio')}
                          onChange={(e) => {
                            if (e.target.checked) setNewTesterApps(prev => [...prev, 'RLM Pro Studio']);
                            else setNewTesterApps(prev => prev.filter(a => a !== 'RLM Pro Studio'));
                          }}
                          className="rounded border-slate-800 text-blue-500 focus:ring-0 bg-slate-950 w-4 h-4"
                        />
                        RLM Pro Studio (AI Music & Vocals)
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input 
                          type="checkbox"
                          checked={newTesterApps.includes('ShareShop Pro')}
                          onChange={(e) => {
                            if (e.target.checked) setNewTesterApps(prev => [...prev, 'ShareShop Pro']);
                            else setNewTesterApps(prev => prev.filter(a => a !== 'ShareShop Pro'));
                          }}
                          className="rounded border-slate-800 text-blue-500 focus:ring-0 bg-slate-950 w-4 h-4"
                        />
                        ShareShop Pro (CRM/Checkout)
                      </label>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Contributor Role (Omega Hub)</label>
                    <select
                      value={newContributorRole}
                      onChange={(e) => setNewContributorRole(e.target.value as ContributorRole)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-emerald-300 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="Developer">Developer — Fleet Builder &amp; Producer</option>
                      <option value="$CREW">$CREW — Studio Steward &amp; Broadcast Ops</option>
                      <option value="$FOOD">$FOOD — Humanitarian Food Aid Corridor</option>
                      <option value="$MED">$MED — Humanitarian Medical Aid Corridor</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Initial Omega Gateway Status</label>
                    <select
                      value={newTesterStatus}
                      onChange={(e: any) => setNewTesterStatus(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="active">Active Omega Gateway Subscription</option>
                      <option value="trialing">Trialing Mode</option>
                      <option value="past_due">Past Due (Billing Retry)</option>
                      <option value="canceled">Canceled / Inactive</option>
                    </select>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Initial Pricing Tier</label>
                    <select
                      value={newTesterTier}
                      onChange={(e: any) => setNewTesterTier(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="free">Free Tier ($0.00 / mo)</option>
                      <option value="creator">Creator Tier ($25.00 / mo)</option>
                      <option value="pro">Pro Studio Tier ($50.00 / mo)</option>
                      <option value="producer">Producer Tier ($100.00 / mo)</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={isSimulating !== null}
                      className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold uppercase tracking-widest text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-blue-500/10 flex items-center justify-center gap-2"
                    >
                      {isSimulating === 'onboard' ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Provisioning Omega Gateway entitlement...
                        </>
                      ) : (
                        <>
                          <Users className="w-4 h-4" />
                          Onboard Tester & Dispatch Welcome Email
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* Email Preview Drawer */}
              {emailPreview && (
                <div className="bg-slate-950 border border-slate-800 p-6 rounded-[32px] space-y-4 animate-in slide-in-from-top duration-300">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-slate-400" />
                      Email Dispatch Logger (Simulated Outbox)
                    </h4>
                    <button 
                      onClick={() => setEmailPreview(null)}
                      className="text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                    >
                      Hide Preview
                    </button>
                  </div>
                  <pre className="bg-slate-900 border border-slate-800 p-4 rounded-xl text-[11px] text-slate-300 font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed text-left">
                    {emailPreview}
                  </pre>
                </div>
              )}

              {/* Tester Registry Table */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-[32px] overflow-hidden">
                <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-widest text-slate-300">
                      Entitled Beta Accounts Registry
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Active list of accounts synchronized with your cloud database context.
                    </p>
                  </div>
                  <div className="text-[10px] bg-slate-950 px-3 py-1.5 border border-slate-800 rounded-lg text-slate-400 font-mono">
                    {testers.length} Total Registered
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/40 text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-800">
                      <tr>
                        <th className="py-4 px-6">Tester Info</th>
                        <th className="py-4 px-6">Granted Entitlements</th>
                        <th className="py-4 px-6">Pricing Tier</th>
                        <th className="py-4 px-6">Omega Gateway Status</th>
                        <th className="py-4 px-6 text-right">Actions &amp; Gateway Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {testers.map((tester) => (
                        <tr key={tester.id} className="hover:bg-slate-950/25 transition-colors">
                          <td className="py-4 px-6">
                            <div className="font-semibold text-white">{tester.name}</div>
                            <div className="text-slate-400 text-[10px] font-mono mt-0.5">{tester.email}</div>
                            <div className="text-[9px] text-slate-500 mt-1">Joined: {new Date(tester.createdAt).toLocaleDateString()}</div>
                          </td>
                          <td className="py-4 px-6 space-y-1.5">
                            <div className="flex flex-wrap gap-1">
                              {['RLM Pro Studio', 'ShareShop Pro'].map((app) => {
                                const active = tester.app_access_list.includes(app);
                                return (
                                  <button
                                    key={app}
                                    onClick={() => handleToggleAppAccess(tester.id, app)}
                                    className={`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide transition-all border cursor-pointer ${
                                      active 
                                        ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' 
                                        : 'bg-slate-950/40 border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-400'
                                    }`}
                                  >
                                    {active ? '✓' : '+'} {app}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <select
                              value={tester.subscription_tier || 'creator'}
                              onChange={(e) => handleUpdateSubscriptionTier(tester.id, e.target.value as any)}
                              className={`px-2.5 py-1 bg-slate-950 border border-slate-850 rounded-lg text-[10px] font-bold uppercase tracking-wider cursor-pointer focus:outline-none ${
                                tester.subscription_tier === 'producer' 
                                  ? 'text-purple-400 border-purple-900/30' 
                                  : tester.subscription_tier === 'pro' 
                                    ? 'text-blue-400 border-blue-900/30' 
                                    : tester.subscription_tier === 'free'
                                      ? 'text-emerald-400 border-emerald-900/30'
                                      : 'text-amber-400 border-amber-900/30'
                              }`}
                            >
                              <option value="free" className="text-emerald-400">Free ($0)</option>
                              <option value="creator" className="text-amber-400">Creator ($25)</option>
                              <option value="pro" className="text-blue-400">Pro Studio ($50)</option>
                              <option value="producer" className="text-purple-400">Producer ($100)</option>
                            </select>
                          </td>
                          <td className="py-4 px-6">
                            {tester.current_subscription_status === 'active' && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-[9px] font-bold text-emerald-400">
                                <Check className="w-3 h-3" /> ACTIVE
                              </span>
                            )}
                            {tester.current_subscription_status === 'trialing' && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-blue-500/10 border border-blue-500/30 rounded-full text-[9px] font-bold text-blue-400">
                                <Check className="w-3 h-3" /> TRIALING
                              </span>
                            )}
                            {tester.current_subscription_status === 'past_due' && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 rounded-full text-[9px] font-bold text-amber-400">
                                <AlertCircle className="w-3 h-3" /> PAST_DUE
                              </span>
                            )}
                            {tester.current_subscription_status === 'canceled' && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-rose-500/10 border border-rose-500/30 rounded-full text-[9px] font-bold text-rose-400">
                                <X className="w-3 h-3" /> CANCELED
                              </span>
                            )}
                            <div className="text-[9px] text-emerald-400/80 font-mono mt-1">{tester.role || 'Developer'} · {RLM_FLEET_META.code}</div>
                          </td>
                          <td className="py-4 px-6 text-right space-y-1.5">
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => {
                                  setOmegaModalTester(tester);
                                  setOmegaModalTier(tester.subscription_tier || 'pro');
                                }}
                                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-500/30 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 shadow-lg shadow-indigo-500/10"
                              >
                                <DollarSign className="w-3 h-3" />
                                Omega Checkout
                              </button>
                              <button
                                onClick={() => handleResetOmegaGateway(tester.id)}
                                disabled={isSimulating !== null}
                                className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 hover:bg-slate-800 hover:border-slate-700 text-slate-300 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1"
                              >
                                {isSimulating === `omega-${tester.id}` ? (
                                  <RefreshCw className="w-2.5 h-2.5 animate-spin text-amber-400" />
                                ) : (
                                  <RefreshCw className="w-2.5 h-2.5 text-blue-400" />
                                )}
                                Reset Gateway
                              </button>
                              <button
                                onClick={() => handleDeleteTester(tester.id)}
                                className="p-1.5 bg-rose-950/30 hover:bg-rose-950/60 border border-rose-900/30 rounded-lg text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                                title="Remove Tester"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* 2. FEEDBACK PORTAL VIEW */}
          {activeSubTab === 'feedback' && (
            <div className="space-y-6">
              <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-[32px] space-y-6">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-rose-400" />
                    Incoming Beta Feedback Portal
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Read, sort, and resolve telemetry messages and feature feedback submitted by authorized app testers.
                  </p>
                </div>

                <div className="space-y-4">
                  {feedbackList.map((fb) => (
                    <div key={fb.id} className="p-5 bg-slate-950 border border-slate-800 rounded-2xl space-y-3 relative overflow-hidden">
                      {/* Rating star/badge top right */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase border bg-slate-900 border-slate-800 text-slate-400">
                            {fb.app}
                          </span>
                          {fb.category === 'bug' && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase bg-rose-500/10 border border-rose-500/20 text-rose-400">
                              Bug
                            </span>
                          )}
                          {fb.category === 'feature' && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase bg-purple-500/10 border border-purple-500/20 text-purple-400">
                              Feature Request
                            </span>
                          )}
                          {fb.category === 'praise' && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                              Praise
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {new Date(fb.timestamp).toLocaleDateString()}
                        </div>
                      </div>

                      {/* Message */}
                      <p className="text-xs text-slate-200 leading-relaxed text-left italic">
                        "{fb.message}"
                      </p>

                      {/* Sender details */}
                      <div className="flex items-center justify-between pt-1 border-t border-slate-800/50 text-[10px]">
                        <div className="text-slate-400">
                          Submitted by: <strong className="text-slate-200">{fb.testerName}</strong> ({fb.testerEmail})
                        </div>
                        <div className="flex text-amber-400 gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i}>{i < fb.rating ? '★' : '☆'}</span>
                          ))}
                        </div>
                      </div>

                      {/* Reply form */}
                      <div className="pt-2">
                        {repliedStatus[fb.id] ? (
                          <div className="p-3 bg-emerald-950/20 border border-emerald-900/30 rounded-xl text-[10px] text-emerald-400 font-medium flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            Reply sent. Developer notification successfully closed!
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <input 
                              type="text"
                              placeholder="Type developer response update..."
                              value={replyText[fb.id] || ''}
                              onChange={(e) => setReplyText(prev => ({ ...prev, [fb.id]: e.target.value }))}
                              className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-[11px] text-slate-200 focus:outline-none focus:border-slate-600"
                            />
                            <button
                              onClick={() => handleReplyFeedback(fb.id)}
                              className="px-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              Send Response
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSubTab === 'ready-to-sell' && (
            <div className="space-y-6">
              
              {/* Product Commercialization Banner */}
              <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-[32px] text-left">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl">
                    <Sparkles className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-widest text-slate-300">
                      Product Commercialization Hub
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Configure live subscription tiers, test automated webhooks, and export production-ready backend and frontend code integrations.
                    </p>
                  </div>
                </div>
              </div>

              {/* TIER STRUCTURES & PRICING PLANS */}
              <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-[32px] space-y-6 text-left">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-400" />
                    Tiered Subscription Configuration & Metadata
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Centralized Omega App Payment Gateway plan codes routed through the main site.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {Object.values(SUBSCRIPTION_TIERS).map((tier) => (
                    <div key={tier.id} className="p-5 bg-slate-950 border border-slate-800/80 rounded-2xl space-y-3 relative overflow-hidden">
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider ${tier.badgeBg} ${tier.badgeColor}`}>
                          {tier.name}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-100">
                          {tier.priceMonthly === 0 ? '$0/mo' : `$${tier.priceMonthly.toFixed(2)}/mo`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed min-h-[36px]">{tier.tagline}</p>
                      
                      <div className="space-y-1 pt-1 border-t border-slate-900">
                        <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Omega Plan Code</div>
                        <div className="bg-slate-900 border border-slate-850 p-2 rounded text-[10px] font-mono text-slate-300 break-all select-all hover:bg-slate-800/50 transition-colors">
                          {tier.omegaPlanCode}
                        </div>
                      </div>

                      <div className="space-y-1 pt-2">
                        {tier.features.map(f => (
                          <div key={f} className="flex items-center gap-1.5 text-[10px] text-slate-300">
                            <span className="text-emerald-500 font-bold">✓</span>
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* LIVE OMEGA GATEWAY WEBHOOK DISPATCH SIMULATOR */}
              <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-[32px] space-y-6 text-left">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
                    <Radio className="w-4 h-4 text-blue-400" />
                    Interactive Omega App Gateway Webhook Simulator
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Construct Omega App main-site webhook payloads and dispatch them to verify RLM Pro Studio entitlement sync.
                  </p>
                </div>

                <form onSubmit={handleDispatchSimulatedWebhook} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    
                    {/* Target Tester Email */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Target Customer / Account</label>
                      <select
                        value={webhookSimulatorTesterId}
                        onChange={(e) => setWebhookSimulatorTesterId(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 cursor-pointer"
                        required
                      >
                        <option value="">-- Choose registered customer --</option>
                        {testers.map(t => (
                          <option key={t.id} value={t.id}>
                            👤 {t.name} ({t.email}) - {t.subscription_tier.toUpperCase()} [{t.current_subscription_status.toUpperCase()}]
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Event Type select */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Omega Gateway Event Type</label>
                      <select
                        value={selectedWebhookType}
                        onChange={(e: any) => setSelectedWebhookType(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-200 cursor-pointer"
                        required
                      >
                        <option value="omega.payment.completed">omega.payment.completed (Grant active status)</option>
                        <option value="omega.subscription.updated">omega.subscription.updated (Downgrade/renew trialing)</option>
                        <option value="omega.payment.renewed">omega.payment.renewed (Prolong active subscription)</option>
                        <option value="omega.payment.failed">omega.payment.failed (Trigger billing failure to past_due)</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={isSimulating !== null || !webhookSimulatorTesterId}
                      className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold uppercase tracking-widest text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-indigo-500/15 flex items-center justify-center gap-2"
                    >
                      {isSimulating === 'webhook-dispatch' ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Constructing payload and dispatching...
                        </>
                      ) : (
                        <>
                          <Radio className="w-4 h-4 text-indigo-200 animate-pulse" />
                          Dispatch Simulated Omega Webhook
                        </>
                      )}
                    </button>
                  </div>

                  {/* Webhook JSON preview panel */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
                      <Code className="w-3.5 h-3.5 text-slate-500" />
                      Dynamic Omega Webhook Payload Preview (JSON)
                    </label>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 h-[210px] overflow-y-auto font-mono text-[9px] text-slate-300 leading-relaxed text-left">
                      <pre>
{JSON.stringify({
  id: `omega_evt_${Math.random().toString(36).substring(6)}`,
  gateway: "omega-app",
  source_app: "rlm-pro-studio",
  created: Math.floor(Date.now() / 1000),
  type: selectedWebhookType,
  data: {
    sessionId: `omega_sess_${Math.random().toString(36).substring(6).toUpperCase()}`,
    userEmail: webhookSimulatorTesterId ? testers.find(t => t.id === webhookSimulatorTesterId)?.email : "customer@example.com",
    status: selectedWebhookType === 'omega.payment.failed' ? 'past_due' : 'active',
    planCode: `omega_rlm_${webhookSimulatorTesterId ? testers.find(t => t.id === webhookSimulatorTesterId)?.subscription_tier : 'pro'}`
  }
}, null, 2)}
                      </pre>
                    </div>
                  </div>
                </form>
              </div>

              {/* OMEGA APP GATEWAY INTEGRATION CODE EXPORTER */}
              <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-[32px] space-y-6 text-left">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
                    <Code className="w-4 h-4 text-emerald-400" />
                    Omega App Gateway Integration Reference
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Centralized payment handoff and webhook verification routing all RLM Pro Studio checkouts through the Omega App main site.
                  </p>
                </div>

                {/* Subtabs for Exporter */}
                <div className="flex border-b border-slate-800">
                  <button
                    onClick={() => setCodeExportTab('node-server')}
                    className={`py-2 px-4 text-xs font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                      codeExportTab === 'node-server'
                        ? 'border-emerald-500 text-white'
                        : 'border-transparent text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    Node.js + Express (Omega Webhook)
                  </button>
                  <button
                    onClick={() => setCodeExportTab('react-client')}
                    className={`py-2 px-4 text-xs font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
                      codeExportTab === 'react-client'
                        ? 'border-emerald-500 text-white'
                        : 'border-transparent text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    React (Omega Gateway Handoff)
                  </button>
                </div>

                {/* Tab Contents */}
                {codeExportTab === 'node-server' ? (
                  <div className="space-y-3">
                    <div className="text-[10px] text-slate-400 leading-relaxed">
                      Server-side HMAC signature verification for webhooks dispatched from the Omega App main site to RLM Pro Studio.
                    </div>
                    <div className="relative">
                      <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto text-[10px] font-mono text-slate-300 leading-relaxed max-h-[380px] overflow-y-auto">
{`import express from 'express';
import crypto from 'crypto';

const app = express();

app.post('/api/omega/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sigHeader = (req.headers['x-omega-signature'] as string) || '';
  const receivedHex = sigHeader.startsWith('sha256=') ? sigHeader.slice(7) : sigHeader;
  const secret = process.env.OMEGA_GATEWAY_SECRET!;
  const bodyStr = req.body.toString('utf8');

  const expectedHex = crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(receivedHex, 'hex'), Buffer.from(expectedHex, 'hex'))) {
    return res.status(400).json({ error: 'Invalid X-Omega-Signature' });
  }

  const event = JSON.parse(bodyStr);
  if (event.type === 'omega.payment.completed') {
    console.log(\`[Omega Direct-Rail] Settled session \${event.data.sessionId} for \${event.data.userEmail}\`);
  }
  res.json({ ok: true, received: true, appId: 'rlm-pro-studio', sdkVersion: '3.0.0-cleanroom' });
});`}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-[10px] text-slate-400 leading-relaxed">
                      Client-side handoff routing paid checkouts to <code>${'{VITE_OMEGA_APP_URL}'}/pay</code> with sorted URLSearchParams HMAC-SHA256 <code>sig</code>.
                    </div>
                    <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto text-[10px] font-mono text-slate-300 leading-relaxed">
{`export const initiateOmegaCheckout = async (tierId: 'creator' | 'pro' | 'producer', userEmail: string) => {
  const response = await fetch('/api/omega/create-gateway-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tierId,
      userEmail,
      railId: 'canada-rtr',
      corridor: 'Global Pool C ($FOOD / $MED)'
    })
  });
  const session = await response.json();
  if (session.gatewayUrl) {
    window.location.assign(session.gatewayUrl);
  }
};`}
                    </pre>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

        {/* Right Column (1 Col) - Broadcast Engine & Live Telemetry Logs */}
        <div className="space-y-8">
          
          {/* Broadcasting Feature */}
          <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-[32px] space-y-4 text-left">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-1.5">
                <Send className="w-4 h-4 text-blue-400" />
                Broadcast Engine (Push Broadcast)
              </h3>
              <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">
                Transmit a beta platform announcement or sandbox system email update to all testers subscribed to a specific target app container.
              </p>
            </div>

            <form onSubmit={handleBroadcastMessage} className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Target App Cohort</label>
                <select
                  value={broadcastApp}
                  onChange={(e) => setBroadcastApp(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 cursor-pointer"
                >
                  <option value="All">📣 All Active Beta Testers (Global)</option>
                  <option value="RLM Pro Studio">🎤 RLM Pro Studio Testers Only</option>
                  <option value="ShareShop Pro">🛒 ShareShop Pro Testers Only</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Subject Line</label>
                <input 
                  type="text" 
                  value={broadcastSubject}
                  onChange={(e) => setBroadcastSubject(e.target.value)}
                  placeholder="e.g., Lyria Beta v1.4 Sandbox Reset Alert"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Announce Message</label>
                <textarea 
                  rows={4}
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Type your message to transmit to active testers..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-[11px] font-sans text-slate-200 focus:outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSimulating !== null}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold uppercase tracking-widest rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {isSimulating === 'broadcast' ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Transmitting broadcast queues...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    Broadcast Message to App
                  </>
                )}
              </button>
            </form>

            {broadcastResult && (
              <div className="p-3 bg-blue-950/20 border border-blue-900/30 rounded-xl text-[10px] text-blue-400 font-mono flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-blue-400" />
                <div className="space-y-0.5">
                  <div className="font-bold">Transmission execution complete!</div>
                  <div className="text-slate-400">{broadcastResult.log}</div>
                </div>
              </div>
            )}
          </div>

          {/* Sandbox Action Logs */}
          <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-[32px] space-y-4 text-left">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-1.5">
                <Code className="w-4 h-4 text-amber-400 animate-pulse" />
                Live API & Webhook Telemetry Logs
              </h3>
              <button 
                onClick={() => setActionLogs([])}
                className="text-[9px] text-slate-500 hover:text-slate-300 font-bold uppercase tracking-wide cursor-pointer"
              >
                Clear
              </button>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 h-[240px] overflow-y-auto font-mono text-[9px] text-slate-300 space-y-1.5 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
              {actionLogs.length === 0 ? (
                <div className="text-slate-500 text-center pt-20 italic">
                  No active server logs capture. Trigger onboarding or a sandbox status reset.
                </div>
              ) : (
                actionLogs.map((log, index) => {
                  let colorClass = 'text-slate-300';
                  if (log.includes('✓')) colorClass = 'text-emerald-400 font-semibold';
                  if (log.includes('❌')) colorClass = 'text-rose-400 font-semibold';
                  if (log.includes('POST') || log.includes('PUT') || log.includes('GET')) colorClass = 'text-blue-400 font-mono';
                  if (log.includes('Omega')) colorClass = 'text-purple-400 font-mono';
                  if (log.includes('🎉')) colorClass = 'text-emerald-400 font-bold';
                  return (
                    <div key={index} className={`leading-relaxed border-b border-slate-900/40 pb-1 ${colorClass}`}>
                      {log}
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

      </div>

      {omegaModalTester && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            
            {/* Header */}
            <div className="p-6 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-indigo-500/10 border border-indigo-500/30 rounded-xl">
                  <Globe className="w-5 h-5 text-indigo-400" />
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-bold text-white uppercase tracking-wider">Omega App Gateway Checkout</h4>
                  <p className="text-[10px] text-indigo-400 font-mono">Centralized Main Site Billing</p>
                </div>
              </div>
              <button 
                onClick={() => setOmegaModalTester(null)}
                className="text-slate-500 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSimulateOmegaCheckout} className="p-6 space-y-4 text-left">
              
              {/* Customer context info */}
              <div className="p-3 bg-slate-950/60 border border-slate-850 rounded-xl space-y-1">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer context</div>
                <div className="text-xs font-semibold text-slate-200">{omegaModalTester.name}</div>
                <div className="text-[10px] text-slate-400 font-mono">{omegaModalTester.email}</div>
              </div>

              {/* Plan structure selection */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Select Subscription Tier</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[
                    { id: 'free', label: 'Free Tier', price: '$0/mo' },
                    { id: 'creator', label: 'Creator', price: '$25/mo' },
                    { id: 'pro', label: 'Pro Studio', price: '$50/mo' },
                    { id: 'producer', label: 'Producer', price: '$100/mo' }
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setOmegaModalTier(p.id as SubscriptionTierId)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                        omegaModalTier === p.id 
                          ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400 font-bold' 
                          : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                      }`}
                    >
                      <span className="text-[10px] uppercase tracking-wider font-bold">{p.label}</span>
                      <span className="text-[10px] font-mono opacity-80">{p.price}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-1 text-[10px] text-slate-400">
                <div className="flex justify-between">
                  <span>Omega Plan Code:</span>
                  <span className="font-mono text-indigo-300">{SUBSCRIPTION_TIERS[omegaModalTier].omegaPlanCode}</span>
                </div>
                <div className="flex justify-between">
                  <span>Gateway Endpoint:</span>
                  <span className="font-mono text-slate-300">/api/omega/create-gateway-session</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOmegaModalTester(null)}
                  className="flex-1 py-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 font-bold uppercase tracking-widest text-[10px] rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSimulating !== null}
                  className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-widest text-[10px] rounded-xl transition-all cursor-pointer shadow-lg shadow-indigo-500/10 flex items-center justify-center gap-1.5"
                >
                  {isSimulating === 'omega-checkout' ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Routing...
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Confirm Omega Handoff
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
};
