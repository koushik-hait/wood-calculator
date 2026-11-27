import type {
  CalcType,
  CurrencyCode,
  InputSource,
  UnitSystem,
  ValidationError,
} from '../domain/math';

export type SQLiteBindValue = string | number | null | boolean | Uint8Array;

export interface SQLiteRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SQLiteExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SQLiteBindValue[]): Promise<SQLiteRunResult>;
  getFirstAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface WoodSpecies {
  id: number;
  nameEn: string;
  nameBn: string;
  defaultRatePerCft: number;
  isFavorite: boolean;
}

export interface CreateSpeciesInput {
  nameEn: string;
  nameBn: string;
  defaultRatePerCft?: number;
  isFavorite?: boolean;
}

export interface UpdateSpeciesPatch {
  nameEn?: string;
  nameBn?: string;
  defaultRatePerCft?: number;
  isFavorite?: boolean;
}

export interface LotRecord {
  id: number;
  title: string;
  customerName: string;
  notes: string;
  currencyCode: CurrencyCode;
  totalCft: number;
  totalCbm: number;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LotItemRecord {
  id: number;
  lotId: number;
  calcType: CalcType;
  woodSpeciesId: number | null;
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number | null;
  widthIn: number | null;
  thicknessIn: number | null;
  taperFactor: number;
  quantity: number;
  ratePerCft: number;
  volumeCft: number;
  amount: number;
  inputSource: InputSource;
  rawTranscript: string | null;
  createdAt: string;
}

export interface LotWithItems extends LotRecord {
  items: LotItemRecord[];
}

export interface CreateLotInput {
  title: string;
  customerName?: string;
  notes?: string;
  currencyCode?: CurrencyCode;
}

export interface UpdateLotMetadataPatch {
  title?: string;
  customerName?: string;
  notes?: string;
  currencyCode?: CurrencyCode;
}

export interface LotItemInput {
  calcType: CalcType;
  woodSpeciesId?: number | null;
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn?: number | null;
  widthIn?: number | null;
  thicknessIn?: number | null;
  taperFactor?: number;
  quantity: number;
  ratePerCft?: number;
  inputSource: InputSource;
  rawTranscript?: string | null;
}

export type AppSettingKey =
  | 'language'
  | 'theme'
  | 'unit_system'
  | 'currency_code'
  | 'shop_name'
  | 'user_name'
  | 'active_lot_draft';

export class LotValidationError extends Error {
  public readonly errors: ValidationError[];

  constructor(message: string, errors: ValidationError[] = []) {
    super(message);
    this.name = 'LotValidationError';
    this.errors = errors;
  }
}
