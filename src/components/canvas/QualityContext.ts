import { createContext, useContext } from 'react'
import { getProfile, type QualityProfile } from '../../lib/quality'

export const QualityContext = createContext<QualityProfile>(getProfile('medium'))
export const useQuality = () => useContext(QualityContext)
