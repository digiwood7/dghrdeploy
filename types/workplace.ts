export type Workplace = {
  id: string; // UUID
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radius_meter: number;
  created_at?: string;
  updated_at?: string;
};

export type WorkplaceInsert = Omit<Workplace, "id" | "created_at" | "updated_at">;
export type WorkplaceUpdate = Partial<WorkplaceInsert>;
