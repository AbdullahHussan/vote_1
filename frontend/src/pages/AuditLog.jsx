import { useEffect, useState } from "react";
import axios from "axios";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, Clock } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function AuditLog({ user, onLogout }) {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    fetchLogs();
    
    // Poll for updates every 5 seconds
    const interval = setInterval(fetchLogs, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchLogs = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/audit-log`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLogs(response.data);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    }
  };

  return (
    <Layout user={user} onLogout={onLogout} active="audit">
      <div className="space-y-6" data-testid="audit-log-page">
        <div>
          <h1 className="text-4xl font-bold text-white mb-2" style={{fontFamily: 'Space Grotesk'}}>Community Audit Log</h1>
          <p className="text-slate-400">Complete transparency of all platform activities</p>
        </div>

        <Card className="bg-slate-800/50 border-slate-700 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-500" />
              Activity Timeline
            </CardTitle>
            <CardDescription className="text-slate-400">
              All actions are logged for public accountability
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {logs.length === 0 ? (
                <p className="text-slate-400 text-center py-8">No activity logged yet</p>
              ) : (
                logs.map((log, index) => (
                  <div
                    key={log.id}
                    className="flex gap-4 pb-4 border-b border-slate-700 last:border-b-0"
                    data-testid={`log-entry-${index}`}
                  >
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <Clock className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div className="flex-1">
                      <p className="text-slate-200">{log.message}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {new Date(log.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-emerald-900/30 to-teal-900/30 border-emerald-700/50">
          <CardHeader>
            <CardTitle className="text-white">About Audit Logs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-300">
              The audit log records all significant actions on the platform including user registrations, 
              votes cast, issues created, and status changes. This creates a transparent, immutable record 
              of all governance activities, building trust through openness.
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}