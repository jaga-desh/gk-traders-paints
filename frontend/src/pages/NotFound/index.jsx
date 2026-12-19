import { PageHeading, PrimaryButton } from '../../components/ui'
import Illustration from '../../components/paint/Illustration'

export default function NotFound() {
  return (
    <section className="page banner"><div className="wrap banner-inner">
      <div className="page-copy">
        <PageHeading>404 — Page not found</PageHeading>
        <PrimaryButton to="/">Back to home</PrimaryButton>
      </div>
      <Illustration subject="interior-paints" splash />
    </div></section>
  )
}
