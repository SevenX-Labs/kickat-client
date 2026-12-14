import { api } from './api';

export interface UpdateBasicProfileDto {
  name?: string;
  email?: string;
  phone?: string;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  dob?: string;
}

export interface CreateAddressDto {
  type?: 'HOME' | 'WORK' | 'OTHER';
  houseFlat?: string;
  buildingStreet?: string;
  city: string;
  state: string;
  country?: string;
  pincode: string;
  landmark?: string;
  deliveryInstructions?: string;
  isDefault?: boolean;
}

export interface CreatePetDto {
  species: 'DOG' | 'CAT' | 'BIRD' | 'FISH' | 'RABBIT' | 'OTHER';
  name: string;
  breed?: string;
  age?: number;
  ageUnit?: 'YEARS' | 'MONTHS';
  gender?: 'MALE' | 'FEMALE' | 'UNKNOWN' | 'PREFER_NOT_TO_SAY';
  weight?: number;
  weightUnit?: 'KG' | 'LBS';
  dietaryPreference?: 'DRY' | 'WET' | 'BOTH' | 'HOME_COOKED' | 'VEG' | 'NON_VEG';
  allergies?: string[];
  healthNotes?: string;
}

export interface Pet {
  id: string;
  userId?: string;
  species: 'DOG' | 'CAT' | 'BIRD' | 'FISH' | 'RABBIT' | 'OTHER';
  name: string;
  breed?: string;
  age?: number;
  ageUnit?: 'YEARS' | 'MONTHS';
  gender?: 'MALE' | 'FEMALE' | 'UNKNOWN' | 'PREFER_NOT_TO_SAY';
  weight?: number;
  weightUnit?: 'KG' | 'LBS';
  dietaryPreference?: string;
  allergies?: string[];
  healthNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}



export interface CreateProfileUnifiedDto {
  name: string;
  email?: string;
  phone?: string;
  gender?: 'MALE' | 'FEMALE' | 'PREFER_NOT_TO_SAY';
  dob?: string;
  addresses?: CreateAddressDto[];
  pets?: CreatePetDto[];
}

export interface CreatePaymentMethodDto {
  type: "UPI" | "BANK_ACCOUNT" | "CARD";
  upiId?: string;
  accountNumber?: string;
  ifscCode?: string;
  accountHolderName?: string;
  bankName?: string;
  cardLast4?: string;
  cardNetwork?: string;
  isDefault?: boolean;
}

export const profileService = {
  /**
   * POST /profile (Unified onboarding profile creation)
   */
  async createOrUpdateProfile(dto: CreateProfileUnifiedDto) {
    return api('/profile', {
      method: 'POST',
      data: dto as unknown as Record<string, unknown>,
    });
  },

  /**
   * GET /profile (Fetch complete profile with addresses and pets)
   */
  async getProfile() {
    return api('/profile', { method: 'GET' });
  },

  /**
   * POST /profile/basic (Step 1: Save Basic Profile)
   */
  async updateBasicProfile(dto: UpdateBasicProfileDto) {
    return api('/profile/basic', {
      method: 'POST',
      data: dto as unknown as Record<string, unknown>,
    });
  },

  /**
   * POST /profile/address (Step 2: Add Delivery Address)
   */
  async addAddress(dto: CreateAddressDto) {
    return api('/profile/address', {
      method: 'POST',
      data: dto as unknown as Record<string, unknown>,
    });
  },

  /**
   * POST /profile/pet (Step 3: Add Pet Profile - triggers profileCompleted: true)
   */
  async addPet(dto: CreatePetDto) {
    return api('/profile/pet', {
      method: 'POST',
      data: dto as unknown as Record<string, unknown>,
    });
  },

  /**
   * PUT /profile/addresses/:id (Update Address by ID)
   */
  async updateAddress(addressId: string, dto: Partial<CreateAddressDto>) {
    return api(`/profile/addresses/${addressId}`, {
      method: 'PUT',
      data: dto as unknown as Record<string, unknown>,
    });
  },

  /**
   * DELETE /profile/addresses/:id (Delete Address by ID)
   */
  async deleteAddress(addressId: string) {
    return api(`/profile/addresses/${addressId}`, {
      method: 'DELETE',
    });
  },

  /**
   * PUT /profile/pets/:id (Update Pet Profile by ID)
   */
  async updatePet(petId: string, dto: Partial<CreatePetDto>) {
    return api(`/profile/pets/${petId}`, {
      method: 'PUT',
      data: dto as unknown as Record<string, unknown>,
    });
  },

  /**
   * DELETE /profile/pets/:id (Delete Pet Profile by ID)
   */
  async deletePet(petId: string) {
    return api(`/profile/pets/${petId}`, {
      method: 'DELETE',
    });
  },

  /**
   * GET /profile/payment-methods
   */
  async getPaymentMethods(): Promise<any> {
    return api("/profile/payment-methods", { method: "GET" });
  },

  /**
   * POST /profile/payment-methods
   */
  async addPaymentMethod(dto: CreatePaymentMethodDto) {
    return api("/profile/payment-methods", {
      method: "POST",
      data: dto as unknown as Record<string, unknown>,
    });
  },

  /**
   * DELETE /profile/payment-methods/:id
   */
  async deletePaymentMethod(methodId: string) {
    return api(`/profile/payment-methods/${methodId}`, {
      method: "DELETE",
    });
  },

  /**
   * PATCH /profile/payment-methods/:id/default
   */
  async setDefaultPaymentMethod(methodId: string) {
    return api(`/profile/payment-methods/${methodId}/default`, {
      method: "PATCH",
    });
  },
};
