'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  CompanyEntity,
  CurrencyRate,
  EntityCode,
  ProductItem,
  CrmLead,
  SupplierFactory,
  SampleDevelopmentOrder,
  SampleStage,
  SampleStatus,
  BuyerSalesOrder,
  OrderStatus,
  LogisticsConsignment,
  StandardFactoryTechPack,
} from '@/types/erp';
import { INITIAL_COMPANIES, INITIAL_CURRENCIES, INITIAL_PRODUCTS } from '@/data/initialData';
import { INITIAL_FACTORIES } from '@/data/initialFactories';
import { INITIAL_SAMPLES } from '@/data/initialSamples';
import { INITIAL_ORDERS } from '@/data/initialOrders';
import crmLeadsData from '@/data/crmLeads.json';
import { Header } from '@/components/Header';
import { Sidebar, ActiveTab, ThemeProfile } from '@/components/Sidebar';
import { ExecutiveDashboard } from '@/components/ExecutiveDashboard';
import { EntityStationOverview } from '@/components/EntityStationOverview';
import { ProductCatalog } from '@/components/ProductCatalog';
import { FactoryManagement } from '@/components/FactoryManagement';
import { SampleManagement } from '@/components/SampleManagement';
import { OrderManagement } from '@/components/OrderManagement';
import { CrmPipeline } from '@/components/CrmPipeline';
import { ProductDetailModal } from '@/components/ProductDetailModal';
import { AddProductModal } from '@/components/AddProductModal';
import { StandardFactoryTechPackModal } from '@/components/StandardFactoryTechPackModal';
import { LogisticsManagement } from '@/components/LogisticsManagement';
import { FinanceManagement } from '@/components/FinanceManagement';
import { ExecutiveReportsSuite } from '@/components/ExecutiveReportsSuite';
import { InventoryManagement } from '@/components/InventoryManagement';
import { CommunicationsHub } from '@/components/CommunicationsHub';
import { DocumentPortal } from '@/components/DocumentPortal';
import { OmnichannelPosSuite } from '@/components/OmnichannelPosSuite';
import { D2cMultichannelSalesSuite } from '@/components/D2cMultichannelSalesSuite';
import { MarketingManagement } from '@/components/MarketingManagement';
import { SalesManagement, SalesSubTab } from '@/components/SalesManagement';
import { UtilitiesManagement } from '@/components/utilities/UtilitiesManagement';
import { DatabaseSettingsModal } from '@/components/DatabaseSettingsModal';
import { AuthWelcomeModal } from '@/components/auth/AuthWelcomeModal';
import { ProfileControlModal } from '@/components/profile/ProfileControlModal';
import { NotificationCenterModal, ErpNotification, INITIAL_NOTIFICATIONS } from '@/components/NotificationCenterModal';
import { UserGuideModal } from '@/components/UserGuideModal';
import { LiveExchangeRateModal } from '@/components/LiveExchangeRateModal';
import { GlobalSearchResultsWindow, GlobalSearchResultItem } from '@/components/GlobalSearchResultsWindow';
import { ArielMcErpSystemBrand } from '@/lib/brand';
import { IDLE_TIMEOUT_MS, buildTimeoutLoginUrl, useIdleLogout } from '@/lib/useIdleLogout';
import { IdleWarningBanner } from '@/components/IdleWarningBanner';
import { AppLockGate } from '@/components/AppLockGate';
import type { DocumentType } from '@/components/OfficialDocumentCenter';

const DynamicOfficialDocumentCenter = dynamic(
  () => import('@/components/OfficialDocumentCenter').then((m) => m.OfficialDocumentCenter),
  { ssr: false }
);
const DynamicArielMCAICopilot = dynamic(
  () => import('@/components/ai/ArielMCAICopilot').then((m) => m.ArielMCAICopilot),
  { ssr: false }
);
import {
  syncLiveExchangeRates,
  getCachedCurrencies,
  getCachedForexMeta,
  ForexSyncPayload,
} from '@/lib/forexSync';
import { PhaseRoadmapPreview } from '@/components/PhaseRoadmapPreview';
import {
  AppearanceMode,
  applyAppearanceModeDom,
  applyEnterpriseThemeDom,
  fetchThemePreferenceFromServer,
  isValidEnterpriseTheme,
  persistThemePreferenceToServer,
  readSharedModeCookie,
  readSharedThemeCookie,
  resolveInitialAppearanceMode,
  resolveInitialEnterpriseTheme,
} from '@/lib/sharedTheme';
import { initialConsignments, securityBudgetPlan, recentSecurityAudits } from '@/data/initialLogistics';
import { UserProfile } from '@/types/auth';
import { INITIAL_USERS, UNASSIGNED_LOCKED_USER } from '@/data/initialUsers';
import {
  fetchProducts,
  persistProduct,
  fetchFactories,
  persistFactory,
  fetchSamples,
  persistSample,
  fetchOrders,
  persistOrder,
  testSupabaseHealth,
} from '@/lib/erpPersistence';
import {
  ALL_PAGE_DEFINITIONS,
  loadFavoritePages,
  togglePageFavorite,
  getPageMeta,
  DEFAULT_FAVORITE_PAGES,
} from '@/lib/favoritesManager';
import { FavoriteKey } from '@/types/favorites';
import {
  Building2,
  Package,
  Factory,
  Globe2,
  TrendingUp,
  ShieldCheck,
  Percent,
  CheckCircle2,
  Layers,
  Users2,
  FlaskConical,
  Repeat,
  Star,
  X,
  Menu,
  LayoutDashboard,
  ShoppingCart,
  Landmark,
} from 'lucide-react';

export default function Home() {
  const [companies, setCompanies] = useState<CompanyEntity[]>(INITIAL_COMPANIES);

  // Favorite Pages State & Persistence
  const [favoritePages, setFavoritePages] = useState<FavoriteKey[]>(DEFAULT_FAVORITE_PAGES);
  const [favoriteToast, setFavoriteToast] = useState<{ message: string; isAdded: boolean } | null>(null);

  React.useEffect(() => {
    setFavoritePages(loadFavoritePages());
  }, []);

  const handleToggleFavorite = (id: FavoriteKey) => {
    const { updatedFavorites, isAdded } = togglePageFavorite(favoritePages, id);
    setFavoritePages(updatedFavorites);
    const meta = getPageMeta(id);
    setFavoriteToast({
      message: isAdded
        ? `Added "${meta.shortLabel}" to Favorite Pages`
        : `Removed "${meta.shortLabel}" from Favorite Pages`,
      isAdded,
    });
  };

  const handleSelectFavorite = (favId: FavoriteKey) => {
    const meta = ALL_PAGE_DEFINITIONS[favId];
    if (meta?.targetTab) {
      setActiveTab(meta.targetTab);
      if (meta.targetTab === 'SALES' && meta.subTab) {
        setSalesInitialSubTab(meta.subTab as SalesSubTab);
        setSalesActiveSubTab(meta.subTab as SalesSubTab);
      }
    } else if (favId in ALL_PAGE_DEFINITIONS) {
      setActiveTab(favId as ActiveTab);
    }
  }

  const handleSelectTab = (tab: ActiveTab) => {
    if (tab === 'BUYERS' || tab === 'SALES') {
      setActiveTab('BUYERS');
      setSalesInitialSubTab('BUYERS');
      setSalesActiveSubTab('BUYERS');
      setSalesInitialBuyerCompany(undefined);
    } else {
      setActiveTab(tab);
    }
  };

  React.useEffect(() => {
    if (!favoriteToast) return;
    const timer = setTimeout(() => setFavoriteToast(null), 3000);
    return () => clearTimeout(timer);
  }, [favoriteToast]);

  // Load and hydrate operating stations from localStorage
  React.useEffect(() => {
    try {
      const savedStations = localStorage.getItem('arielmc_erp_operating_stations_v1');
      if (savedStations) {
        const parsed = JSON.parse(savedStations);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCompanies(parsed);
        }
      }
    } catch {}
  }, []);

  const handleUpdateCompaniesList = (updated: CompanyEntity[]) => {
    setCompanies(updated);
    try {
      localStorage.setItem('arielmc_erp_operating_stations_v1', JSON.stringify(updated));
    } catch {}
  };

  const handleAddCompany = (newCompany: CompanyEntity) => {
    const updated = [...companies, newCompany];
    handleUpdateCompaniesList(updated);
  };

  const handleEditCompany = (updatedCompany: CompanyEntity) => {
    const updated = companies.map((c) => (c.code === updatedCompany.code ? updatedCompany : c));
    handleUpdateCompaniesList(updated);
  };

  const handleDeleteCompany = (codeToDelete: EntityCode) => {
    if (companies.length <= 1) {
      alert('Cannot delete the only remaining operating station. At least one sovereign station must remain active.');
      return;
    }
    const updated = companies.filter((c) => c.code !== codeToDelete);
    if (activeEntityCode === codeToDelete && updated.length > 0) {
      setActiveEntityCode(updated[0].code);
    }
    handleUpdateCompaniesList(updated);
  };

  const handleResetCompanies = () => {
    handleUpdateCompaniesList(INITIAL_COMPANIES);
    setActiveEntityCode('ARIEL_BD');
  };

  const [activeEntityCode, setActiveEntityCode] = useState<EntityCode>('ARIEL_BD');
  const [currencies, setCurrencies] = useState<CurrencyRate[]>(INITIAL_CURRENCIES);
  const [forexMeta, setForexMeta] = useState<ForexSyncPayload | null>(null);
  const [isForexSyncing, setIsForexSyncing] = useState(false);
  const [activeCurrencyCode, setActiveCurrencyCode] = useState<string>('USD');
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [factories, setFactories] = useState<SupplierFactory[]>(INITIAL_FACTORIES);
  const [samples, setSamples] = useState<SampleDevelopmentOrder[]>(INITIAL_SAMPLES);
  const [orders, setOrders] = useState<BuyerSalesOrder[]>(INITIAL_ORDERS);
  const [consignments, setConsignments] = useState<LogisticsConsignment[]>(initialConsignments);
  const [crmLeads] = useState<CrmLead[]>(crmLeadsData as CrmLead[]);
  const [activeTab, setActiveTab] = useState<ActiveTab>('DASHBOARD');
  const [searchQuery, setSearchQuery] = useState('');
  const [theme, setTheme] = useState<ThemeProfile>('crm-green');
  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>('light');
  const userPickedThemeRef = React.useRef<boolean>(false);
  const lastServerThemeRef = React.useRef<ThemeProfile | null>(null);

  React.useEffect(() => {
    try {
      const initialTheme = resolveInitialEnterpriseTheme('arielmc_erp_theme') as ThemeProfile;
      setTheme(initialTheme);
      applyEnterpriseThemeDom(initialTheme, 'arielmc_erp_theme', {
        syncCookie: Boolean(readSharedThemeCookie()),
      });
      const initialMode = resolveInitialAppearanceMode('arielmc_erp_appearance_mode');
      setAppearanceMode(initialMode);
      applyAppearanceModeDom(initialMode, 'arielmc_erp_appearance_mode', {
        syncCookie: false,
      });
    } catch {
      // ignore
    }
  }, []);

  const notifyParentThemeSync = (payload: { theme?: ThemeProfile; mode?: AppearanceMode }) => {
    try {
      if (typeof window !== 'undefined' && window.self !== window.top && window.parent) {
        window.parent.postMessage({ type: 'arielmc-theme-sync', ...payload }, '*');
      }
    } catch {
      // ignore cross-origin postMessage errors
    }
  };

  const handleSelectAppearanceMode = (mode: AppearanceMode) => {
    setAppearanceMode(mode);
    applyAppearanceModeDom(mode, 'arielmc_erp_appearance_mode', { syncCookie: true });
    notifyParentThemeSync({ mode });
  };

  const handleSelectTheme = (newTheme: ThemeProfile) => {
    const resolved = (isValidEnterpriseTheme(newTheme) ? newTheme : 'crm-green') as ThemeProfile;
    userPickedThemeRef.current = true;
    lastServerThemeRef.current = resolved;
    setTheme(resolved);
    applyEnterpriseThemeDom(resolved, 'arielmc_erp_theme');
    notifyParentThemeSync({ theme: resolved });
    void persistThemePreferenceToServer(resolved);
  };

  // User Profile & Authentication State (Strictly server-verified; locked by default)
  const [users, setUsers] = useState<UserProfile[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<UserProfile>(UNASSIGNED_LOCKED_USER);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(true);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileFocusSection, setProfileFocusSection] = useState<'notifications' | null>(null);

  // Cross-platform theme sync when switching tabs/devices
  React.useEffect(() => {
    const syncCrossAppTheme = () => {
      const cookieTheme = readSharedThemeCookie();
      if (cookieTheme) {
        setTheme(cookieTheme as ThemeProfile);
        applyEnterpriseThemeDom(cookieTheme, 'arielmc_erp_theme', { syncCookie: false });
      }
      const cookieMode = readSharedModeCookie();
      if (cookieMode) {
        setAppearanceMode(cookieMode);
        applyAppearanceModeDom(cookieMode, 'arielmc_erp_appearance_mode', { syncCookie: false });
      }
      if (isAuthenticated) {
        void fetchThemePreferenceFromServer().then((serverTheme) => {
          if (serverTheme && serverTheme !== lastServerThemeRef.current) {
            lastServerThemeRef.current = serverTheme as ThemeProfile;
            setTheme(serverTheme as ThemeProfile);
            applyEnterpriseThemeDom(serverTheme, 'arielmc_erp_theme');
          }
        });
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncCrossAppTheme();
      }
    };
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      if (appearanceMode === 'system') {
        applyAppearanceModeDom('system', 'arielmc_erp_appearance_mode', { syncCookie: false });
      }
    };
    mq?.addEventListener?.('change', handleMediaChange);
    window.addEventListener('focus', syncCrossAppTheme);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      mq?.removeEventListener?.('change', handleMediaChange);
      window.removeEventListener('focus', syncCrossAppTheme);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isAuthenticated, appearanceMode]);

  // Station Notifications State
  const [notifications, setNotifications] = useState<ErpNotification[]>(INITIAL_NOTIFICATIONS);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);

  // Purge legacy client-side auth storage and verify real server session on mount
  React.useEffect(() => {
    try {
      localStorage.removeItem('arielmc_erp_all_users_v1');
      localStorage.removeItem('arielmc_erp_current_user_v1');
      localStorage.removeItem('arielmc_erp_auth_session_active');
      const cachedNotifs = localStorage.getItem('arielmc_erp_notifications_v1');
      if (cachedNotifs) {
        setNotifications(JSON.parse(cachedNotifs));
      }
    } catch {}

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled && res.ok && data?.authenticated && data?.user) {
          const u = data.user;
          if (isValidEnterpriseTheme(u.preferredTheme)) {
            lastServerThemeRef.current = u.preferredTheme as ThemeProfile;
            if (!userPickedThemeRef.current) {
              setTheme(u.preferredTheme as ThemeProfile);
              applyEnterpriseThemeDom(u.preferredTheme, 'arielmc_erp_theme');
            }
          }
          const initials =
            String(u.fullName || u.email || 'AMC')
              .split(' ')
              .map((n: string) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 3) || 'AMC';
          setCurrentUser({
            id: u.id,
            name: u.fullName || u.email,
            email: u.email,
            phone: u.phone || '',
            designation: u.designation || 'Authorized Personnel',
            department: u.department || 'GENERAL',
            role: u.role,
            approvalStatus: u.approvalStatus,
            allowedApps: u.allowedApps || [],
            entityAccess: u.entityAccess || ['ARIEL_BD'],
            primaryEntity: (u.entityAccess?.[0] || 'ARIEL_BD') as EntityCode,
            avatarInitials: initials,
            avatarColor: u.role === 'SUPER_ADMIN' ? '#C8A96A' : '#1F3A2E',
            twoFactorEnabled: Boolean(u.mfaEnabled),
            twoFactorMethod: u.mfaEnabled ? 'AUTHENTICATOR_APP' : 'NONE',
            status: 'ACTIVE',
            lastLogin: new Date().toISOString(),
            createdDate: (u.createdAt || new Date().toISOString()).split('T')[0],
            activeSessions: [],
            securityLogs: [],
          });
          setIsAuthenticated(true);
          setIsAuthModalOpen(false);
        } else if (!cancelled) {
          setIsAuthenticated(false);
          setIsAuthModalOpen(true);
        }
      } catch {
        if (!cancelled) {
          setIsAuthenticated(false);
          setIsAuthModalOpen(true);
        }
      } finally {
        if (!cancelled) setIsAuthChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleNotificationRead = (id: string) => {
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n));
      try {
        localStorage.setItem('arielmc_erp_notifications_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      try {
        localStorage.setItem('arielmc_erp_notifications_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleClearAllNotifications = () => {
    setNotifications([]);
    try {
      localStorage.setItem('arielmc_erp_notifications_v1', JSON.stringify([]));
    } catch {}
  };

  const handleUpdateCurrentUser = (updated: UserProfile) => {
    setCurrentUser(updated);
  };

  const handleUpdateUserList = (updatedList: UserProfile[]) => {
    setUsers(updatedList);
  };

  const handleLoginSuccess = (user: UserProfile) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    setIsAuthModalOpen(false);
  };

  const handleRegisterUser = () => {
    // Registration is strictly server-side pending approval; never auto-authenticates
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setCurrentUser(UNASSIGNED_LOCKED_USER);
    setIsAuthenticated(false);
    setIsProfileModalOpen(false);
    setIsAuthModalOpen(true);
  };

  const handleIdleTimeout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setCurrentUser(UNASSIGNED_LOCKED_USER);
    setIsAuthenticated(false);
    setIsProfileModalOpen(false);
    setIsAuthModalOpen(true);
    if (typeof window !== 'undefined') {
      const dest = buildTimeoutLoginUrl(window.location.pathname, window.location.search);
      window.location.assign(dest);
    }
  };

  const { warningSecondsRemaining, staySignedIn } = useIdleLogout({
    enabled: isAuthenticated,
    onTimeout: handleIdleTimeout,
    onKeepAlive: async () => {
      try {
        const res = await fetch('/api/auth/refresh', {
          method: 'POST',
          cache: 'no-store',
          credentials: 'same-origin',
        });
        if (res.status === 401) {
          return false;
        }
        return true;
      } catch {
        return true;
      }
    },
    onCheckServerRemainingMs: async () => {
      try {
        const res = await fetch('/api/auth/me?passive=1', { cache: 'no-store' });
        const data = await res.json();
        if (!data?.authenticated) return null;
        return typeof data.sessionRemainingSeconds === 'number'
          ? data.sessionRemainingSeconds * 1000
          : IDLE_TIMEOUT_MS;
      } catch {
        return IDLE_TIMEOUT_MS;
      }
    },
  });

  // Modals
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingTechPack, setViewingTechPack] = useState<StandardFactoryTechPack | null>(null);
  const [isDocCenterOpen, setIsDocCenterOpen] = useState(false);
  const [docCenterType, setDocCenterType] = useState<DocumentType>('COMMERCIAL_INVOICE');
  const [docCenterOrderId, setDocCenterOrderId] = useState<string | undefined>(undefined);
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);
  const [isDbConnected, setIsDbConnected] = useState(false);
  const [isUserGuideModalOpen, setIsUserGuideModalOpen] = useState(false);
  const [isForexModalOpen, setIsForexModalOpen] = useState(false);
  const [isArielAiOpen, setIsArielAiOpen] = useState(false);
  const [isSearchWindowOpen, setIsSearchWindowOpen] = useState(false);
  const [isSearchWindowMinimized, setIsSearchWindowMinimized] = useState(false);
  const [salesInitialSubTab, setSalesInitialSubTab] = useState<SalesSubTab | undefined>(undefined);
  const [salesActiveSubTab, setSalesActiveSubTab] = useState<SalesSubTab>('OVERVIEW');
  const [salesInitialBuyerCompany, setSalesInitialBuyerCompany] = useState<string | undefined>(undefined);

  const handleSelectSearchResult = (result: GlobalSearchResultItem) => {
    setActiveTab(result.tab);
    if (result.category === 'PRODUCTS' && result.dataItem) {
      setSelectedProduct(result.dataItem);
    } else if (result.category === 'DOCUMENTS') {
      handleOpenDocCenter('COMMERCIAL_INVOICE');
    } else if (result.category === 'STATIONS' && result.dataItem) {
      setActiveEntityCode(result.dataItem.code);
    } else if (result.category === 'BUYERS') {
      setSalesInitialSubTab('BUYERS');
      setSalesActiveSubTab('BUYERS');
      if (result.dataItem?.buyerCompany) {
        setSalesInitialBuyerCompany(result.dataItem.buyerCompany);
      }
    } else if (result.category === 'NAVIGATION') {
      if (result.tab === 'DOCUMENTS') {
        handleOpenDocCenter('COMMERCIAL_INVOICE');
      } else if (result.id === 'nav_forex') {
        setIsForexModalOpen(true);
      } else if (result.id === 'nav_buyers') {
        setSalesInitialSubTab('BUYERS');
        setSalesActiveSubTab('BUYERS');
      }
    }
  };

  // Live Exchange Rate Sync Handler (Bangladesh Bank statutory rates & Interbank feeds)
  const handleRefreshForex = React.useCallback(async () => {
    setIsForexSyncing(true);
    try {
      const result = await syncLiveExchangeRates();
      if (result && result.currencies) {
        setCurrencies(result.currencies);
        setForexMeta(result.meta);
      }
    } catch (err) {
      console.error('Forex sync error:', err);
    } finally {
      setIsForexSyncing(false);
    }
  }, []);

  // Hydrate cached forex rates and trigger fresh live sync only when authenticated
  React.useEffect(() => {
    if (!isAuthenticated) return;
    const cachedCurrs = getCachedCurrencies();
    const cachedMeta = getCachedForexMeta();
    if (cachedCurrs) setCurrencies(cachedCurrs);
    if (cachedMeta) setForexMeta(cachedMeta);

    handleRefreshForex();
  }, [isAuthenticated, handleRefreshForex]);

  // Persistent Storage Initial Hydration & Connection Ping
  const loadPersistentData = React.useCallback(async () => {
    try {
      const health = await testSupabaseHealth();
      setIsDbConnected(health.connected);

      const [persistedProds, persistedFacs, persistedSmps, persistedOrds] = await Promise.all([
        fetchProducts(),
        fetchFactories(),
        fetchSamples(),
        fetchOrders(),
      ]);

      if (persistedProds && persistedProds.length > 0) setProducts(persistedProds);
      if (persistedFacs && persistedFacs.length > 0) setFactories(persistedFacs);
      if (persistedSmps && persistedSmps.length > 0) setSamples(persistedSmps);
      if (persistedOrds && persistedOrds.length > 0) setOrders(persistedOrds);
    } catch (e) {
      console.warn('ArielMC ERP persistence hydration fallback active:', e);
    }
  }, []);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    loadPersistentData();
  }, [isAuthenticated, loadPersistentData]);

  const handleOpenDocCenter = (type?: DocumentType, orderId?: string) => {
    if (type) setDocCenterType(type);
    if (orderId) setDocCenterOrderId(orderId);
    setIsDocCenterOpen(true);
  };

  const activeEntity = companies.find((c) => c.code === activeEntityCode) || companies[0];
  const activeCurrency = currencies.find((c) => c.code === activeCurrencyCode) || currencies[0];

  const handleAddProduct = (newProd: ProductItem) => {
    setProducts((prev) => [newProd, ...prev]);
    persistProduct(newProd).catch(console.error);
    if (newProd.standardTechPack) {
      setViewingTechPack(newProd.standardTechPack);
    }
  };

  const handleAddFactory = (newFactory: SupplierFactory) => {
    setFactories((prev) => [newFactory, ...prev]);
    persistFactory(newFactory).catch(console.error);
  };

  const handleUpdateFactory = (updated: SupplierFactory) => {
    setFactories((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
    persistFactory(updated).catch(console.error);
  };

  const handleDeleteFactory = (factoryId: string) => {
    setFactories((prev) => prev.filter((f) => f.id !== factoryId));
  };

  const handleAddSample = (newSample: SampleDevelopmentOrder) => {
    setSamples((prev) => [newSample, ...prev]);
    persistSample(newSample).catch(console.error);
    if (newSample.standardTechPack) {
      setViewingTechPack(newSample.standardTechPack);
    }
  };

  const handleUpdateSampleStatus = (
    sdoId: string,
    newStatus: SampleStatus,
    feedbackComments?: string
  ) => {
    setSamples((prev) =>
      prev.map((s) => {
        if (s.id !== sdoId) return s;
        const updated: SampleDevelopmentOrder = { ...s, status: newStatus };
        if (feedbackComments) {
          updated.feedbacks = [
            ...s.feedbacks,
            {
              id: `fb-${Date.now()}`,
              date: new Date().toISOString().split('T')[0],
              reviewedBy: `${s.buyerCompany} Commercial Team`,
              verdict:
                newStatus === 'APPROVED' || newStatus === 'APPROVED_WITH_COMMENTS'
                  ? 'APPROVED'
                  : 'REVISE_SAMPLE',
              aestheticScore: newStatus === 'APPROVED' ? 9 : 7,
              workmanshipScore: newStatus === 'APPROVED' ? 9 : 7,
              dimensionalAccuracyScore: newStatus === 'APPROVED' ? 9 : 7,
              comments: feedbackComments,
            },
          ];
        }
        persistSample(updated).catch(console.error);
        return updated;
      })
    );
  };

  const handleAdvanceSampleStage = (sdoId: string, nextStage: SampleStage) => {
    setSamples((prev) =>
      prev.map((s) => {
        if (s.id !== sdoId) return s;
        const updated: SampleDevelopmentOrder = {
          ...s,
          stage: nextStage,
          roundNumber: 1,
          status: 'TECH_PACK_SENT',
        };
        persistSample(updated).catch(console.error);
        return updated;
      })
    );
  };

  const handleAddOrder = (newOrder: BuyerSalesOrder) => {
    setOrders((prev) => [newOrder, ...prev]);
    persistOrder(newOrder).catch(console.error);
  };

  const handleUpdateOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updated = { ...o, status: newStatus };
        persistOrder(updated).catch(console.error);
        return updated;
      })
    );
  };

  const handleUpdateMilestoneStatus = (
    orderId: string,
    milestoneId: string,
    newStatus: 'COMPLETED' | 'ON_TRACK' | 'AT_RISK' | 'DELAYED'
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const updatedTna = o.timeAndAction.map((m) =>
          m.id === milestoneId ? { ...m, status: newStatus } : m
        );
        const updated = { ...o, timeAndAction: updatedTna };
        persistOrder(updated).catch(console.error);
        return updated;
      })
    );
  };

  // Quick Stats
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const totalSkus = products.length;
  const totalLeads = crmLeads.length;
  const totalFactories = factories.length;
  const avgMargin = (
    products.reduce((acc, curr) => acc + curr.costing.arielSourcingMarginPct, 0) / (totalSkus || 1)
  ).toFixed(1);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
  }, [theme]);

  const workspaceBg = 'bg-[#FAF9F5]';

  if (isAuthChecking) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#091510] text-[#C8A96A] text-xs font-mono tracking-widest">
        VERIFYING ENTERPRISE AUTHENTICATION...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-screen bg-[#091510]">
        <AuthWelcomeModal
          isOpen={true}
          forceLock={true}
          onLoginSuccess={handleLoginSuccess}
          allUsers={users}
          onRegisterUser={handleRegisterUser}
        />
      </div>
    );
  }

  return (
    <div 
      id="arielmc-erp-root" 
      data-theme={theme} 
      className={`flex min-h-screen lg:h-screen w-full overflow-x-hidden lg:overflow-hidden ${workspaceBg} text-[#1A1A1A] selection:bg-[#C9A86A] selection:text-[#1F3A2E] transition-colors`}
    >
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab === 'SALES' ? 'BUYERS' : activeTab}
        onSelectTab={handleSelectTab}
        activeEntity={activeEntity}
        companies={companies}
        onSelectEntity={setActiveEntityCode}
        theme={theme}
        isMobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onSignOut={handleSignOut}
        onOpenNotifications={() => {
          setProfileFocusSection('notifications');
          setIsProfileModalOpen(true);
        }}
      />

      {/* Main Content Pane */}
      <div className="flex-1 flex flex-col min-h-screen lg:h-screen min-w-0 overflow-x-hidden lg:overflow-hidden bg-[var(--background)]">
        {/* Global Header (Permanently pinned at top) */}
        <Header
          companies={companies}
          activeEntity={activeEntity}
          onSelectEntity={setActiveEntityCode}
          currencies={currencies}
          activeCurrency={activeCurrency}
          onSelectCurrency={setActiveCurrencyCode}
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (q.trim()) {
              setIsSearchWindowOpen(true);
            }
          }}
          onOpenSearchWindow={() => {
            setIsSearchWindowOpen(true);
            setIsSearchWindowMinimized(false);
          }}
          onCloseSearchWindow={() => {
            setIsSearchWindowOpen(false);
          }}
          isSearchWindowOpen={isSearchWindowOpen}
          isSearchWindowMinimized={isSearchWindowMinimized}
          theme={theme}
          onSelectTheme={handleSelectTheme}
          appearanceMode={appearanceMode}
          onSelectAppearanceMode={handleSelectAppearanceMode}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenDocumentCenter={() => handleOpenDocCenter('COMMERCIAL_INVOICE')}
          onOpenDatabaseSettings={() => setIsDbModalOpen(true)}
          isDatabaseConnected={isDbConnected}
          currentUser={currentUser}
          onOpenProfileControl={() => {
            setProfileFocusSection(null);
            setIsProfileModalOpen(true);
          }}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onOpenUserGuide={() => setIsUserGuideModalOpen(true)}
          onOpenArielAi={() => setIsArielAiOpen((prev) => !prev)}
          isArielAiOpen={isArielAiOpen}
          onOpenForexSync={() => setIsForexModalOpen(true)}
          isForexSyncing={isForexSyncing}
          onRefreshForex={handleRefreshForex}
          favoritePages={favoritePages}
          onToggleFavorite={handleToggleFavorite}
          onSelectFavorite={handleSelectFavorite}
          onOpenNotifications={() => setIsNotificationCenterOpen(true)}
          unreadNotificationsCount={notifications.filter((n) => !n.read).length}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
        />

        {/* Mobile Wrapped Module Pill Bar (< lg, 2-3 lines, zero horizontal scroll) */}
        <div className="lg:hidden bg-[#162B22] border-b border-[#2C5240] px-3 py-2 flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'DASHBOARD', label: 'Overview' },
              { id: 'PRODUCTS', label: 'Products' },
              { id: 'FACTORIES', label: 'Factories' },
              { id: 'RND', label: 'Samples' },
              { id: 'SALES', label: 'Sales / CRM' },
              { id: 'ORDERS', label: 'Orders' },
              { id: 'INVENTORY', label: 'Inventory' },
              { id: 'LOGISTICS', label: 'Logistics' },
              { id: 'FINANCE', label: 'Finance' },
            ] as { id: ActiveTab; label: string }[]
          ).map((item) => {
            const isAct = activeTab === item.id || (item.id === 'SALES' && activeTab === 'BUYERS');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  isAct
                    ? 'bg-[#C8A96A] text-[#1F3A2E] border-[#C8A96A] shadow-xs'
                    : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Dashboard Workspace (Independent Smooth Scroll) */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 lg:p-8 pb-24 lg:pb-8 space-y-4 sm:space-y-6 max-w-7xl mx-auto w-full">
          {/* Universal Page Header Context Bar with 1-Click "Add to Fav" / "Favorited" Action */}
          <div className="flex items-center justify-between p-3 sm:px-4 sm:py-2.5 rounded-xl bg-white border border-[#DDE3DD] shadow-xs select-none">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 hidden sm:inline">
                  {(activeTab === 'SALES' && salesActiveSubTab === 'BUYERS') || (activeTab as any) === 'BUYERS'
                    ? 'Sales & Commercial'
                    : ALL_PAGE_DEFINITIONS[activeTab]?.category || 'Module'}
                </span>

                {(activeTab === 'SALES' && salesActiveSubTab === 'BUYERS') || (activeTab as any) === 'BUYERS' ? (
                  <div className="flex items-center gap-1.5 min-w-0 text-xs">
                    <span className="text-slate-500 font-medium truncate">Sales Hub</span>
                    <span className="text-slate-400">/</span>
                    <span className="font-bold text-[#1F3A2E] font-heading truncate bg-[#1F3A2E]/10 px-2 py-0.5 rounded border border-[#1F3A2E]/20">
                      Strategic Accounts (Living Portfolio)
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-bold text-[#1F3A2E] font-heading truncate">
                    {ALL_PAGE_DEFINITIONS[activeTab]?.label || activeTab}
                  </span>
                )}

                {ALL_PAGE_DEFINITIONS[activeTab]?.badge && !((activeTab === 'SALES' && salesActiveSubTab === 'BUYERS') || (activeTab as any) === 'BUYERS') && (
                  <span className="text-[10px] px-2 py-0.2 rounded-full bg-[#C8A96A]/20 text-[#8B6B2E] font-bold border border-[#C8A96A]/40 font-mono hidden md:inline">
                    {ALL_PAGE_DEFINITIONS[activeTab]?.badge}
                  </span>
                )}
              </div>
            </div>

            {/* "Add to Fav" / "Favorited" Action Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              {(activeTab === 'SALES' && salesActiveSubTab === 'BUYERS') || (activeTab as any) === 'BUYERS' ? (
                <>
                  {/* Primary Favorite: Strategic Accounts */}
                  <button
                    id="page-add-to-fav-strategic-accounts"
                    type="button"
                    onClick={() => handleToggleFavorite('STRATEGIC_ACCOUNTS')}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer select-none shrink-0 ${
                      favoritePages.includes('STRATEGIC_ACCOUNTS')
                        ? 'bg-amber-50 text-amber-900 border-2 border-amber-400 ring-2 ring-amber-400/20 shadow-amber-100/50 hover:bg-amber-100'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 hover:border-amber-400 hover:text-amber-800'
                    }`}
                    title={
                      favoritePages.includes('STRATEGIC_ACCOUNTS')
                        ? 'Remove "Strategic Accounts" from Favorite Pages'
                        : 'Add "Strategic Accounts" to Favorite Pages'
                    }
                  >
                    <Star
                      className={`w-4 h-4 transition-transform ${
                        favoritePages.includes('STRATEGIC_ACCOUNTS')
                          ? 'fill-amber-400 text-amber-500 scale-110'
                          : 'text-slate-400 hover:text-amber-500'
                      }`}
                    />
                    <span>
                      {favoritePages.includes('STRATEGIC_ACCOUNTS')
                        ? 'Strategic Accounts Favorited'
                        : 'Fav Strategic Accounts'}
                    </span>
                  </button>

                  {/* Secondary Favorite: Entire Sales Hub Page */}
                  <button
                    id="page-add-to-fav-sales-hub"
                    type="button"
                    onClick={() => handleToggleFavorite('SALES')}
                    className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      favoritePages.includes('SALES')
                        ? 'bg-amber-50 text-amber-800 border border-amber-300'
                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50 border border-slate-200'
                    }`}
                    title={
                      favoritePages.includes('SALES')
                        ? 'Remove "Sales Hub" from Favorite Pages'
                        : 'Add whole "Sales Hub" to Favorite Pages'
                    }
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        favoritePages.includes('SALES')
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-400'
                      }`}
                    />
                    <span>{favoritePages.includes('SALES') ? 'Sales Hub Fav' : 'Fav Whole Page'}</span>
                  </button>
                </>
              ) : (
                <button
                  id={`page-add-to-fav-${activeTab.toLowerCase()}`}
                  type="button"
                  onClick={() => handleToggleFavorite(activeTab)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer select-none shrink-0 ${
                    favoritePages.includes(activeTab)
                      ? 'bg-amber-50 text-amber-900 border-2 border-amber-400 ring-2 ring-amber-400/20 shadow-amber-100/50 hover:bg-amber-100'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 hover:border-amber-400 hover:text-amber-800'
                  }`}
                  title={
                    favoritePages.includes(activeTab)
                      ? `Remove "${ALL_PAGE_DEFINITIONS[activeTab]?.label || activeTab}" from Favorite Pages`
                      : `Add "${ALL_PAGE_DEFINITIONS[activeTab]?.label || activeTab}" to Favorite Pages`
                  }
                >
                  <Star
                    className={`w-4 h-4 transition-transform ${
                      favoritePages.includes(activeTab)
                        ? 'fill-amber-400 text-amber-500 scale-110'
                        : 'text-slate-400 hover:text-amber-500'
                    }`}
                  />
                  <span>{favoritePages.includes(activeTab) ? 'Favorited' : 'Add to Fav'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Active View Content */}
          {activeTab === 'DASHBOARD' && (
            <ExecutiveDashboard
              companies={companies}
              activeEntity={activeEntity}
              onSelectEntity={setActiveEntityCode}
              totalProducts={totalSkus}
              totalFactories={totalFactories}
              totalLeads={totalLeads}
              totalOrders={orders.length}
              onNavigate={setActiveTab}
              theme={theme}
              activeCurrency={activeCurrency}
            />
          )}
          {activeTab === 'STATIONS' && (
            <EntityStationOverview
              companies={companies}
              activeEntity={activeEntity}
              onSelectEntity={setActiveEntityCode}
              onAddCompany={handleAddCompany}
              onEditCompany={handleEditCompany}
              onDeleteCompany={handleDeleteCompany}
              onResetCompanies={handleResetCompanies}
              onNavigateToDocuments={() => setActiveTab('DOCUMENTS')}
              theme={theme}
            />
          )}

          {activeTab === 'PRODUCTS' && (
            <ProductCatalog
              products={products}
              activeCurrency={activeCurrency}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onSelectProduct={setSelectedProduct}
              searchQuery={searchQuery}
              onUpdateProduct={(updated) => {
                setProducts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
                persistProduct(updated).catch(console.error);
              }}
            />
          )}

          {activeTab === 'FACTORIES' && (
            <FactoryManagement
              factories={factories}
              onAddFactory={handleAddFactory}
              onUpdateFactory={handleUpdateFactory}
              onDeleteFactory={handleDeleteFactory}
            />
          )}

          {(activeTab === 'SALES' || (activeTab as any) === 'BUYERS') && (
            <SalesManagement
              orders={orders}
              crmLeads={crmLeads}
              factories={factories}
              products={products}
              activeEntity={activeEntity}
              activeCurrency={activeCurrency}
              currencies={currencies}
              onNavigateTab={handleSelectTab}
              onAddOrder={handleAddOrder}
              onOpenDocumentCenter={handleOpenDocCenter}
              theme={theme}
              initialSubTab={activeTab === 'BUYERS' ? 'BUYERS' : salesInitialSubTab}
              initialBuyerCompany={salesInitialBuyerCompany}
              onSubTabChange={(subTab) => {
                setSalesActiveSubTab(subTab);
                if (salesInitialSubTab && salesInitialSubTab !== subTab) {
                  setSalesInitialSubTab(undefined);
                }
              }}
              favoritePages={favoritePages}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {activeTab === 'CRM' && (
            <CrmPipeline
              initialLeads={crmLeads}
              theme={theme}
              activeEntity={activeEntity}
              activeCurrency={activeCurrency}
              onNavigateTab={setActiveTab}
              onAddOrder={handleAddOrder}
              onAddSample={handleAddSample}
            />
          )}

          {activeTab === 'RND' && (
            <SampleManagement
              samples={samples}
              factories={factories}
              products={products}
              crmLeads={crmLeads}
              onAddSample={handleAddSample}
              onUpdateSampleStatus={handleUpdateSampleStatus}
              onAdvanceSampleStage={handleAdvanceSampleStage}
              theme={theme}
            />
          )}

          {activeTab === 'ORDERS' && (
            <OrderManagement
              orders={orders}
              factories={factories}
              products={products}
              crmLeads={crmLeads}
              activeEntity={activeEntity}
              currencies={currencies}
              onAddOrder={handleAddOrder}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
              onOpenDocumentCenter={handleOpenDocCenter}
            />
          )}

          {activeTab === 'LOGISTICS' && (
            <LogisticsManagement
              consignments={consignments}
              securityBudget={securityBudgetPlan}
              securityIncidents={recentSecurityAudits}
              onAddConsignment={(newCng) => setConsignments((prev) => [newCng, ...prev])}
            />
          )}

          {activeTab === 'FINANCE' && (
            <FinanceManagement theme={theme} />
          )}

          {activeTab === 'REPORTS' && (
            <ExecutiveReportsSuite
              activeEntity={activeEntity}
              activeCurrency={activeCurrency}
              theme={theme}
            />
          )}

          {activeTab === 'INVENTORY' && (
            <InventoryManagement activeCurrency={activeCurrency} />
          )}

          {activeTab === 'COMMUNICATIONS' && (
            <CommunicationsHub />
          )}

          {activeTab === 'DOCUMENTS' && (
            <DocumentPortal
              companies={companies}
              activeEntity={activeEntity}
              theme={theme}
            />
          )}

          {activeTab === 'ECOM' && (
            <D2cMultichannelSalesSuite
              isBdStation={activeEntity.code === 'ARIEL_BD'}
              bdtRate={121.5}
              onNavigateToInventory={() => setActiveTab('INVENTORY')}
            />
          )}

          {activeTab === 'POS' && (
            <OmnichannelPosSuite
              products={products}
              theme={theme}
              onNavigateToOrders={() => setActiveTab('ORDERS')}
            />
          )}

          {activeTab === 'MARKETING' && (
            <MarketingManagement
              activeEntity={activeEntity}
              activeCurrency={activeCurrency}
              theme={theme}
              products={products}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'UTILITIES' && (
            <UtilitiesManagement
              activeEntity={activeEntity}
              activeCurrency={activeCurrency}
              theme={theme}
            />
          )}

          {activeTab !== 'STATIONS' &&
            activeTab !== 'DOCUMENTS' &&
            activeTab !== 'ECOM' &&
            activeTab !== 'POS' &&
            activeTab !== 'PRODUCTS' &&
            activeTab !== 'FACTORIES' &&
            activeTab !== 'SALES' &&
            activeTab !== 'CRM' &&
            activeTab !== 'RND' &&
            activeTab !== 'ORDERS' &&
            activeTab !== 'LOGISTICS' &&
            activeTab !== 'FINANCE' &&
            activeTab !== 'REPORTS' &&
            activeTab !== 'INVENTORY' &&
            activeTab !== 'COMMUNICATIONS' &&
            activeTab !== 'MARKETING' &&
            activeTab !== 'UTILITIES' && (
              <PhaseRoadmapPreview
                activeTab={activeTab}
                onNavigateToProducts={() => setActiveTab('PRODUCTS')}
              />
            )}

          {/* Institutional Master System Footer */}
          <footer className="pt-8 pb-4 text-center border-t border-[#DDE3DD] mt-12 select-none">
            <ArielMcErpSystemBrand size="sm" align="center" showCopyright={true} />
          </footer>
        </main>
      </div>

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        activeCurrency={activeCurrency}
        onClose={() => setSelectedProduct(null)}
      />

      {/* Add New Master Product Modal */}
      <AddProductModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddProduct={handleAddProduct}
      />

      {/* Standard Factory Tech-Pack Official Document Modal */}
      <StandardFactoryTechPackModal
        isOpen={!!viewingTechPack}
        onClose={() => setViewingTechPack(null)}
        techPack={viewingTechPack}
      />

      {/* Official PDF Document Engine Modal */}
      {isDocCenterOpen && (
        <DynamicOfficialDocumentCenter
          isOpen={isDocCenterOpen}
          onClose={() => setIsDocCenterOpen(false)}
          initialDocumentType={docCenterType}
          initialOrderId={docCenterOrderId}
          activeEntity={activeEntity}
          activeCurrency={activeCurrency}
          theme={theme}
        />
      )}

      {/* Supabase PostgreSQL Database & Persistent Storage Modal */}
      <DatabaseSettingsModal
        isOpen={isDbModalOpen}
        onClose={() => setIsDbModalOpen(false)}
        onDataSynced={loadPersistentData}
        theme={theme}
      />

      {/* Enterprise Authentication Gateway & Welcome Modal (Strict 2SA Enforcement) */}
      <AuthWelcomeModal
        isOpen={isAuthModalOpen}
        onClose={isAuthenticated ? () => setIsAuthModalOpen(false) : undefined}
        forceLock={!isAuthenticated}
        onLoginSuccess={handleLoginSuccess}
        allUsers={users}
        onRegisterUser={handleRegisterUser}
      />

      {/* Station Notifications Center Modal */}
      <NotificationCenterModal
        isOpen={isNotificationCenterOpen}
        onClose={() => setIsNotificationCenterOpen(false)}
        notifications={notifications}
        onNavigateTab={(tab) => {
          if (tab in ALL_PAGE_DEFINITIONS || tab === 'SAMPLES' || tab === 'LOGISTICS' || tab === 'CYBER_SECURITY') {
            setActiveTab(tab as ActiveTab);
          }
        }}
        onMarkAllAsRead={handleMarkAllNotificationsRead}
        onClearAll={handleClearAllNotifications}
        onToggleRead={handleToggleNotificationRead}
        onManagePush={() => {
          setIsNotificationCenterOpen(false);
          setProfileFocusSection('notifications');
          setIsProfileModalOpen(true);
        }}
      />

      {/* User Profile Control & 2SA Management Modal */}
      <ProfileControlModal
        isOpen={isProfileModalOpen}
        onClose={() => {
          setIsProfileModalOpen(false);
          setProfileFocusSection(null);
        }}
        currentUser={currentUser}
        onUpdateCurrentUser={handleUpdateCurrentUser}
        allUsers={users}
        onUpdateUserList={handleUpdateUserList}
        onSignOut={handleSignOut}
        focusSection={profileFocusSection}
      />

      {/* Autonomous Enterprise AI Assistant "ArielMC" */}
      {isArielAiOpen && (
        <DynamicArielMCAICopilot
          activeEntity={activeEntity}
          activeCurrency={activeCurrency}
          products={products}
          factories={factories}
          samples={samples}
          orders={orders}
          consignments={consignments}
          crmLeads={crmLeads}
          theme={theme}
          isOpen={isArielAiOpen}
          onToggleOpen={setIsArielAiOpen}
          onNavigateTab={setActiveTab}
          onOpenDocumentCenter={() => handleOpenDocCenter('COMMERCIAL_INVOICE')}
          onOpenDatabaseSettings={() => setIsDbModalOpen(true)}
          onOpenUserGuide={() => setIsUserGuideModalOpen(true)}
          onOpenProfileControl={() => {
            setProfileFocusSection(null);
            setIsProfileModalOpen(true);
          }}
        />
      )}

      {/* Live Exchange Rate Sync & Bangladesh Bank Statutory Matrix Modal */}
      <LiveExchangeRateModal
        isOpen={isForexModalOpen}
        onClose={() => setIsForexModalOpen(false)}
        currencies={currencies}
        onCurrenciesUpdated={setCurrencies}
        forexMeta={forexMeta}
        onMetaUpdated={setForexMeta}
        theme={theme}
      />

      {/* ArielMC ERP Official User Guide Modal */}
      <UserGuideModal
        isOpen={isUserGuideModalOpen}
        onClose={() => setIsUserGuideModalOpen(false)}
        theme={theme}
      />

      {/* Global ERP Search Results Window (Floating Window with Minimize & Close - Requirements 2.a, 2.b, 2.c, 2.d) */}
      <GlobalSearchResultsWindow
        isOpen={isSearchWindowOpen}
        isMinimized={isSearchWindowMinimized}
        onMinimize={() => setIsSearchWindowMinimized(true)}
        onRestore={() => setIsSearchWindowMinimized(false)}
        onClose={() => setIsSearchWindowOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        theme={theme}
        products={products}
        orders={orders}
        factories={factories}
        samples={samples}
        companies={companies}
        onSelectResult={handleSelectSearchResult}
      />

      {/* Favorite Pages Toast Notification */}
      {favoriteToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#12231B] text-white border-2 border-[#C8A96A] shadow-2xl animate-in slide-in-from-bottom-4 duration-200 select-none">
          <Star className={`w-4 h-4 ${favoriteToast.isAdded ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
          <span className="text-xs font-bold font-heading">{favoriteToast.message}</span>
          <button
            type="button"
            onClick={() => setFavoriteToast(null)}
            className="ml-2 text-white/50 hover:text-white cursor-pointer"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <AppLockGate
        enabled={isAuthenticated}
        userEmail={currentUser?.email}
        userName={currentUser?.name}
        onUnlocked={() => staySignedIn()}
        onSignOut={handleSignOut}
      />

      <IdleWarningBanner
        secondsRemaining={warningSecondsRemaining}
        operatorEmail={currentUser?.email}
        operatorName={currentUser?.name}
        onStaySignedIn={staySignedIn}
        onSignOutNow={handleSignOut}
      />

      {/* Mobile Fixed 5-Button Bottom Navigation Dock (< lg) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#12231B]/95 backdrop-blur-md border-t border-[#2C5240] shadow-2xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 px-1 py-1">
          {(
            [
              { id: 'DASHBOARD' as ActiveTab, label: 'Home', icon: LayoutDashboard },
              { id: 'PRODUCTS' as ActiveTab, label: 'Products', icon: Package },
              { id: 'ORDERS' as ActiveTab, label: 'Orders', icon: ShoppingCart },
              { id: 'FINANCE' as ActiveTab, label: 'Finance', icon: Landmark },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                  active ? 'text-[#C8A96A]' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-slate-300 hover:text-white transition cursor-pointer"
          >
            <Menu className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
