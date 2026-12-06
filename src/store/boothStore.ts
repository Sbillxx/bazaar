import { create } from 'zustand';

export interface Booth {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  price: number;
  status: 'available' | 'pending' | 'dp' | 'lunas' | 'booked' | 'sold' | 'disabled';
  category: string;
  color?: string | null;
  assetType?: 'tent' | 'table';
  ownerId?: string | null;
  ownerName?: string | null;
}

export interface EventLayout {
  id: string;
  imageUrl: string;
  imgWidth: number;
  imgHeight: number;
  updatedAt?: string;
}

interface BoothState {
  booths: Booth[];
  layout: EventLayout | null;
  selectedBoothId: string | null;
  hoveredBoothId: string | null;
  searchQuery: string;
  filterStatus: string;
  filterCategory: string;
  minPrice: number;
  maxPrice: number;

  // Canvas Transform State (Zoom and Pan)
  scale: number;
  panX: number;
  panY: number;
  isDraggingCanvas: boolean;

  loading: boolean;
  error: string | null;

  // Setters
  setSelectedBoothId: (id: string | null) => void;
  setHoveredBoothId: (id: string | null) => void;
  setSearchQuery: (query: string) => void;
  setFilterStatus: (status: string) => void;
  setFilterCategory: (category: string) => void;
  setPriceRange: (min: number, max: number) => void;
  setCanvasTransform: (scale: number, panX: number, panY: number) => void;
  setIsDraggingCanvas: (isDragging: boolean) => void;

  // REST API Actions
  fetchBooths: () => Promise<void>;
  fetchLayout: () => Promise<void>;
  bookBooth: (boothId: string, token: string, products?: string, notes?: string) => Promise<boolean>;
  cancelBooking: (bookingId: string, token: string) => Promise<boolean>;

  // Admin REST API Actions
  adminCreateBooth: (booth: Partial<Booth>, token: string) => Promise<Booth | null>;
  adminUpdateBooth: (id: string, updates: Partial<Booth>, token: string) => Promise<boolean>;
  adminDeleteBooth: (id: string, token: string) => Promise<boolean>;
  adminSaveLayout: (boothsToSave: { id: string; x: number; y: number; width: number; height: number; rotation: number }[], token: string) => Promise<boolean>;
  adminUploadLayoutImage: (file: File, token: string, width?: number, height?: number) => Promise<boolean>;
  adminUpdateLayoutDimensions: (width: number, height: number, token: string) => Promise<boolean>;

  // Realtime Socket Sync Handlers
  onBoothUpdated: (booth: Booth) => void;
  onBoothCreated: (booth: Booth) => void;
  onBoothDeleted: (id: string) => void;
  onLayoutUpdated: (layout: EventLayout) => void;
}

const API_URL = '/api';

export const useBoothStore = create<BoothState>((set, get) => ({
  booths: [],
  layout: null,
  selectedBoothId: null,
  hoveredBoothId: null,
  searchQuery: '',
  filterStatus: 'all',
  filterCategory: 'all',
  minPrice: 0,
  maxPrice: 10000000,

  scale: 1,
  panX: 0,
  panY: 0,
  isDraggingCanvas: false,

  loading: false,
  error: null,

  // Setters
  setSelectedBoothId: (selectedBoothId) => set({ selectedBoothId }),
  setHoveredBoothId: (hoveredBoothId) => set({ hoveredBoothId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setFilterStatus: (filterStatus) => set({ filterStatus }),
  setFilterCategory: (filterCategory) => set({ filterCategory }),
  setPriceRange: (minPrice, maxPrice) => set({ minPrice, maxPrice }),
  setCanvasTransform: (scale, panX, panY) => set({ scale, panX, panY }),
  setIsDraggingCanvas: (isDraggingCanvas) => set({ isDraggingCanvas }),

  // Fetch Booths list
  fetchBooths: async () => {
    set({ loading: true, error: null });
    try {
      const response = await fetch(`${API_URL}/booths`);
      if (!response.ok) throw new Error('Failed to fetch booths database');
      const booths = await response.json();
      set({ booths, loading: false });
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  // Fetch Event Layout blueprint
  fetchLayout: async () => {
    try {
      const response = await fetch(`${API_URL}/layout?_t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Failed to fetch blueprint layout');
      const layout = await response.json();
      set({ layout });
    } catch (err: any) {
      console.error(err.message);
    }
  },

  // Reserving a booth (Komitmen / Pending)
  bookBooth: async (boothId, token, products, notes) => {
    set({ error: null });
    try {
      const response = await fetch(`${API_URL}/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ boothId, products, notes }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to complete booking');

      set((state) => ({
        booths: state.booths.map((b) =>
          b.id === boothId ? { ...b, status: 'pending' } : b
        ),
      }));
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  // Canceling reservation
  cancelBooking: async (bookingId, token) => {
    try {
      const response = await fetch(`${API_URL}/bookings/${bookingId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to cancel reservation');
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  // Admin Actions
  adminCreateBooth: async (boothData, token) => {
    try {
      const response = await fetch(`${API_URL}/booths`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(boothData),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to create new booth');
      set((state) => ({
        booths: state.booths.some((b) => b.id === data.id)
          ? state.booths
          : [...state.booths, data].sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return data as Booth;
    } catch (err: any) {
      set({ error: err.message });
      return null;
    }
  },

  adminUpdateBooth: async (id, updates, token) => {
    try {
      const response = await fetch(`${API_URL}/booths/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to update booth properties');
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  adminDeleteBooth: async (id, token) => {
    try {
      const response = await fetch(`${API_URL}/booths/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to delete booth');
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  adminSaveLayout: async (boothsToSave, token) => {
    try {
      const response = await fetch(`${API_URL}/booths/save-layout`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ booths: boothsToSave }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to save bulk layout modifications');
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  adminUploadLayoutImage: async (file, token, width, height) => {
    try {
      const formData = new FormData();
      formData.append('image', file);
      if (width) formData.append('imgWidth', width.toString());
      if (height) formData.append('imgHeight', height.toString());

      const response = await fetch(`${API_URL}/layout/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to upload background image');
      set({ layout: data });
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  adminUpdateLayoutDimensions: async (width, height, token) => {
    try {
      const response = await fetch(`${API_URL}/layout`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ imgWidth: width, imgHeight: height }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to update dimensions');
      set({ layout: data });
      return true;
    } catch (err: any) {
      set({ error: err.message });
      return false;
    }
  },

  // WebSocket Live Updates
  onBoothUpdated: (updatedBooth) => {
    set((state) => ({
      booths: state.booths.map((b) => (b.id === updatedBooth.id ? updatedBooth : b)),
    }));
  },

  onBoothCreated: (newBooth) => {
    set((state) => {
      if (state.booths.some((b) => b.id === newBooth.id)) {
        return state;
      }
      return {
        booths: [...state.booths, newBooth].sort((a, b) => a.name.localeCompare(b.name)),
      };
    });
  },

  onBoothDeleted: (id) => {
    set((state) => ({
      booths: state.booths.filter((b) => b.id !== id),
      selectedBoothId: state.selectedBoothId === id ? null : state.selectedBoothId,
    }));
  },

  onLayoutUpdated: (updatedLayout) => {
    set({ layout: updatedLayout });
  },
}));
