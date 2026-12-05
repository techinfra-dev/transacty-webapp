import { AxiosError } from 'axios'
import { axiosInstance } from '../../../api/axiosInstance.ts'
import { getPortalAuthHeaders } from '../../../api/portalAuthHeaders.ts'
import type { PortalEnvironment } from '../../../types/portalEnvironment.ts'
import { stripInternalProviderNames } from '../../../utils/stripProviderNames.ts'
import {
  createNuvionEntityPayloadSchema,
  nuvionEntitySchema,
  type CreateNuvionEntityPayload,
  type NuvionEntity,
} from './nuvionEntitySchemas.ts'

export class NuvionEntityNotFoundError extends Error {
  constructor(message = 'No business entity found for this environment.') {
    super(message)
    this.name = 'NuvionEntityNotFoundError'
  }
}

function getNuvionEntityApiErrorMessage(error: unknown) {
  const fallback = 'Unable to complete the business entity request right now.'
  if (error instanceof AxiosError && error.response?.data) {
    const responseData = error.response.data as {
      message?: unknown
      error?: unknown
      merchantFacingError?: { message?: unknown }
    }
    const merchantMessage = responseData.merchantFacingError?.message
    if (typeof merchantMessage === 'string' && merchantMessage.trim()) {
      return stripInternalProviderNames(merchantMessage) || fallback
    }
    if (typeof responseData.message === 'string' && responseData.message.trim()) {
      return stripInternalProviderNames(responseData.message) || fallback
    }
    if (typeof responseData.error === 'string' && responseData.error.trim()) {
      return stripInternalProviderNames(responseData.error) || fallback
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return stripInternalProviderNames(error.message) || fallback
  }
  return fallback
}

export async function getNuvionEntity(
  environment: PortalEnvironment,
): Promise<NuvionEntity | null> {
  try {
    const response = await axiosInstance.get('me/nuvion/entity', {
      headers: getPortalAuthHeaders(),
      params: { environment },
    })
    return nuvionEntitySchema.parse(response.data)
  } catch (error) {
    if (error instanceof AxiosError && error.response?.status === 404) {
      return null
    }
    throw new Error(getNuvionEntityApiErrorMessage(error))
  }
}

export async function createNuvionEntity(
  payload: CreateNuvionEntityPayload,
): Promise<NuvionEntity> {
  try {
    const body = createNuvionEntityPayloadSchema.parse(payload)
    const response = await axiosInstance.post('me/nuvion/entity', body, {
      headers: getPortalAuthHeaders(),
    })
    return nuvionEntitySchema.parse(response.data)
  } catch (error) {
    throw new Error(getNuvionEntityApiErrorMessage(error))
  }
}
