// "Open statement": a hidden file input. Picking a file starts the import and goes to Add statement.
import { useRef, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { startImport, startSampleImport, STATEMENT_ACCEPT } from '@/pipeline/importRun'

export function OpenStatementButton({
  children = 'Open statement',
  className,
  variant = 'default',
}: {
  children?: ReactNode
  className?: string
  variant?: 'default' | 'outline'
}) {
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  return (
    <>
      <Button variant={variant} className={className} onClick={() => input.current?.click()}>
        <FolderOpen aria-hidden="true" />
        {children}
      </Button>
      <input
        ref={input}
        type="file"
        accept={STATEMENT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // allow picking the same file again
          if (!file) return
          void startImport(file)
          navigate('/add')
        }}
      />
    </>
  )
}

export function TrySampleButton({ className }: { className?: string }) {
  const navigate = useNavigate()
  return (
    <Button
      variant="outline"
      className={className}
      onClick={() => {
        void startSampleImport()
        navigate('/add')
      }}
    >
      Try sample data
    </Button>
  )
}
