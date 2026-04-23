export type UserRole = 'hand' | 'manager' | 'owner';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
  ranchId?: string;
}

export interface Station {
  id: string;
  name: string;
  type: 'Trough' | 'Feeder' | 'Gate' | 'Fence' | 'Other';
  zoneId: string;
  ranchId: string;
  qrCode?: string;
  gpsLat?: number;
  gpsLng?: number;
  lastInspectedAt?: string;
  lastInspectedBy?: string;
  openIssueCount?: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  inputType: 'boolean' | 'scale5' | 'photo' | 'text';
  required: boolean;
}

export interface ChecklistTemplate {
  id: string;
  stationType: string;
  items: ChecklistItem[];
}

export interface Inspection {
  id: string;
  stationId: string;
  ranchHandId: string;
  ranchId: string;
  zoneId: string;
  startedAt: string;
  submittedAt: string;
  syncedAt?: string;
  gpsLat?: number;
  gpsLng?: number;
  items: { templateItemId: string; value: any; photoUrl?: string }[];
  status: 'complete' | 'attention_required';
  offlinePending?: boolean;
}

export interface Issue {
  id: string;
  stationId: string;
  ranchId: string;
  zoneId: string;
  ranchHandId: string;
  category: 'Water' | 'Feeder' | 'Fence' | 'Equipment' | 'Animal' | 'Safety';
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  photoUrl?: string;
  gpsLat?: number;
  gpsLng?: number;
  reportedAt: string;
  status: 'open' | 'assigned' | 'resolved';
  notes?: string;
  assignedTo?: string; // User ID of assignee
  assignedAt?: string;
  expectedResolutionDate?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
  resolutionPhotoUrl?: string;
}

export interface Alert {
  id: string;
  type: 'critical-issue' | 'low-feed' | 'missed-check' | 'freeze-event';
  stationId?: string;
  ranchId?: string;
  message: string;
  timestamp: string;
  severity: 'high' | 'medium' | 'critical';
  read: boolean;
  relatedId?: string; // ID of issue, inspection, or freeze event
}

export interface FreezeEvent {
  id: string;
  status: 'active' | 'resolved';
  declaredAt: string;
  declaredBy: string;
  resolvedAt?: string;
  resolvedBy?: string;
  title: string;
  description: string;
}

export interface FreezeCheck {
  id: string;
  eventId: string;
  stationId: string;
  ranchId: string;
  staffId: string;
  staffName: string;
  timestamp: string;
  waterFlowing: boolean;
  icePresent: boolean;
  actionTaken: string;
  photoUrl: string;
}

export interface Route {
  id: string;
  ranchHandId: string;
  date: string;
  ranchId: string;
  stationIds: string[];
  status: 'pending' | 'in_progress' | 'complete';
}
