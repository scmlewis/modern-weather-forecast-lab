import { ErrorBoundary } from './components/ErrorBoundary';
import { WeatherDashboard } from './pages/WeatherDashboard';

export default function App() {
  return (
    <ErrorBoundary>
      <WeatherDashboard />
    </ErrorBoundary>
  );
}
