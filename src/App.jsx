import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import TeachersPage from './pages/TeachersPage'
import { SubjectsPage, GroupsPage, RoomsPage, DepartmentsPage, SemestersPage } from './pages/MasterPages'
import InstitutionPage from './pages/InstitutionPage'
import AssignmentsPage from './pages/AssignmentsPage'
import TimetablePage from './pages/TimetablePage'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/teachers" element={<TeachersPage />} />
        <Route path="/subjects" element={<SubjectsPage />} />
        <Route path="/groups" element={<GroupsPage />} />
        <Route path="/rooms" element={<RoomsPage />} />
        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/semesters" element={<SemestersPage />} />
        <Route path="/institution" element={<InstitutionPage />} />
        <Route path="/assignments" element={<AssignmentsPage />} />
        <Route path="/timetable" element={<TimetablePage />} />
      </Routes>
    </Layout>
  )
}
