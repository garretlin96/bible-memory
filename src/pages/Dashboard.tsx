import VerseSearch from '../components/VerseSearch'
import AppLayout from '../components/AppLayout'

export default function Dashboard() {
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto w-full px-6 py-12">
        <VerseSearch />
      </div>
    </AppLayout>
  )
}