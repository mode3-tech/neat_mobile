import type { DeviceInfo } from './device.types';

/**
 * Request/response shapes for the v2 registration endpoints
 * (`{host}/api/v2/auth/...`, tagged "Registration v2" in the OpenAPI spec at
 * /openapi/doc.json — note /swagger/doc.json currently 500s).
 *
 * Responses use the same ApiEnvelope as v1, so these types describe the inner
 * `data` object only.
 */

export interface V2OtpRequestResponse {
  otp_id: string;
}

/**
 * Shared response DTO for /otp/phone/verify, /otp/email/verify and
 * /validate/bvn. On /validate/bvn the fields identify the provider:
 * Providus returns both ids empty, Optimus sets `requires_otp`, and Wema
 * returns a `verification_id` with `requires_otp` false (a face check follows).
 */
export interface V2VerificationResponse {
  /** On /validate/bvn, non-empty only under Wema, where it keys bvn-with-face. */
  verification_id: string;
  /** Optimus reference for the provider OTP step. Empty under Providus. */
  provider_reference_id: string;
  /**
   * Whether a provider OTP step is required. Meaningful ONLY on the
   * /validate/bvn response — the phone and email verify endpoints return it
   * because they share this DTO, not because it applies to them.
   */
  requires_otp: boolean;
  /**
   * Requested from backend so the name can be prefilled (register rejects a
   * name that doesn't match the BVN). Not in the spec yet.
   */
  first_name?: string;
  last_name?: string;
}

export interface V2ResendOtpResponse {
  /**
   * A NEW reference. The old one is dead after a resend, so this must
   * overwrite the stored providerReferenceId or the next /otp/verify fails.
   */
  reference_id: string;
}

export interface V2BvnValidationPayload {
  bvn: string;
  /** ISO date, `YYYY-MM-DD`. */
  dob: string;
  email: string;
  referral_code?: string;
}

export interface V2VerifyProviderOtpPayload {
  phone_no: string;
  otp_token: string;
  email: string;
  reference_id: string;
}

/**
 * Body for POST /v2/auth/register. Everything except `referral_code` and the
 * two Wema fields is required by the backend.
 *
 * v2 sends the raw `bvn` and `nin`, not verification ids. The one exception is
 * `bvn_w_face_verification_id`, which Wema requires and the other providers
 * ignore.
 */
export interface V2RegisterPayload {
  first_name: string;
  last_name: string;
  /** ISO date, `YYYY-MM-DD`. */
  dob: string;
  email: string;
  email_verification_id: string;
  /** Free string — the backend does not constrain this to an enum. */
  gender: string;
  /** Free string — the backend does not constrain this to an enum. */
  marital_status: string;
  mothers_maiden_name: string;
  address: string;
  house_no: string;
  phone_number: string;
  phone_verification_id: string;
  bvn: string;
  nin: string;
  password: string;
  confirm_password: string;
  transaction_pin: string;
  confirm_transaction_pin: string;
  /** Required and non-nullable server-side — never omit, always send a bool. */
  is_biometrics_enabled: boolean;
  referral_code?: string;
  bvn_w_face_verification_id?: string;
  /** Opts in to a 202 `pending` result instead of a blocking request. */
  supports_pending: boolean;
  device: DeviceInfo;
}

export interface V2BvnFaceValidationPayload {
  verification_id: string;
  bvn: string;
  /** Raw base64, no data-URI prefix. */
  image: string;
}

export interface V2BvnFaceValidationResponse {
  bvn_w_face_verification_id: string;
}

export interface V2WemaFaceUrlResponse {
  /** Contains Wema's API key (`x_tk`). Never log, store or send it anywhere. */
  url: string;
}

/** `pending` means Wema hasn't reported a result to the backend yet. */
export interface V2WemaFaceStatusResponse {
  status: 'pending' | 'verified' | 'failed';
  /** On `failed`, Wema's own error text. */
  message?: string;
}

export type V2RegisterStatus = 'completed' | 'pending' | 'failed' | 'expired';

/**
 * Returned by both /register and /register/status. Tokens are present only on
 * `completed`; `registration_id` and `claim_token` only on `pending`.
 */
export interface V2RegisterResponse {
  status: V2RegisterStatus;
  access_token?: string;
  refresh_token?: string;
  registration_id?: string;
  claim_token?: string;
  login_required?: boolean;
  message?: string;
}

export interface V2RegistrationStatusPayload {
  registration_id: string;
  claim_token: string;
}
