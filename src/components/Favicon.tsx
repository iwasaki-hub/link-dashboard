import { useMemo, useState } from 'react'
import { validFavicon } from '../utils/favicon'
import { Icon } from './Icon'

export function Favicon({ dataUrl, name, className = 'size-7' }: { dataUrl?: string; name: string; className?: string }) {
  const [failed, setFailed] = useState<string | undefined>()
  const valid = useMemo(() => validFavicon(dataUrl), [dataUrl])
  return dataUrl && valid && failed !== dataUrl ? <img src={dataUrl} alt="" width={28} height={28} className={className} decoding="async" onError={() => setFailed(dataUrl)} /> : <Icon name={name} className={className} />
}
