import { useEffect, useState } from "react";
import axios from "axios";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Users, FileText, Vote, Activity } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Dashboard({ user, onLogout }) {
  const [voteData, setVoteData] = useState([]);
  const [stats, setStats] = useState({ totalVotes: 0, totalIssues: 0, recentActivity: 0 });
  const [ws, setWs] = useState(null);

  useEffect(() => {
    fetchData();
    
    // WebSocket connection
    const wsUrl = BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://');
    const websocket = new WebSocket(`${wsUrl}/ws`);
    
    websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'vote_update') {
        setVoteData(message.data);
        calculateStats(message.data);
      }
    };
    
    setWs(websocket);
    
    return () => {
      if (websocket) websocket.close();
    };
  }, []);

  // Trigger window resize when data loads to fix chart rendering
  useEffect(() => {
    if (voteData && voteData.length > 0) {
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 100);
    }
  }, [voteData]);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [votesRes, issuesRes] = await Promise.all([
        axios.get(`${API}/votes`, config),
        axios.get(`${API}/issues`, config)
      ]);
      
      setVoteData(votesRes.data);
      calculateStats(votesRes.data, issuesRes.data.length);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const calculateStats = (votes, issueCount) => {
    const totalVotes = votes.reduce((sum, v) => sum + v.vote_count, 0);
    setStats({
      totalVotes,
      totalIssues: issueCount || stats.totalIssues,
      recentActivity: totalVotes + (issueCount || stats.totalIssues)
    });
  };

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'];

  return (
    <Layout user={user} onLogout={onLogout} active="dashboard">
      <div className="space-y-6" data-testid="dashboard">
        <div>
          <h1 className="text-4xl font-bold text-white mb-2" style={{fontFamily: 'Space Grotesk'}}>Dashboard</h1>
          <p className="text-slate-400">Welcome back, {user.username}!</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-slate-800/50 border-slate-700 backdrop-blur-sm hover:bg-slate-800/70 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-300">Total Votes</CardTitle>
              <Vote className="w-4 h-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white" data-testid="total-votes">{stats.totalVotes}</div>
              <p className="text-xs text-slate-400 mt-1">Cast in mock election</p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700 backdrop-blur-sm hover:bg-slate-800/70 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-300">Public Issues</CardTitle>
              <FileText className="w-4 h-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white" data-testid="total-issues">{stats.totalIssues}</div>
              <p className="text-xs text-slate-400 mt-1">Reported by citizens</p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800/50 border-slate-700 backdrop-blur-sm hover:bg-slate-800/70 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-300">Activity</CardTitle>
              <Activity className="w-4 h-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{stats.recentActivity}</div>
              <p className="text-xs text-slate-400 mt-1">Total engagements</p>
            </CardContent>
          </Card>
        </div>

        {/* Vote Chart */}
        <Card className="bg-slate-800/50 border-slate-700 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-white" style={{fontFamily: 'Space Grotesk'}}>Live Election Results</CardTitle>
            <CardDescription className="text-slate-400">Real-time vote distribution</CardDescription>
          </CardHeader>
          <CardContent>
            {voteData && voteData.length > 0 ? (
              <div style={{ width: '100%', height: 350, minHeight: 350 }}>
                <ResponsiveContainer key={voteData.length}>
                  <BarChart data={voteData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f1f5f9'
                      }}
                    />
                    <Bar dataKey="vote_count" fill="#10b981" radius={[8, 8, 0, 0]}>
                      {voteData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[350px] flex items-center justify-center text-slate-400">
                Loading election data...
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Info */}
        <Card className="bg-gradient-to-br from-emerald-900/30 to-teal-900/30 border-emerald-700/50">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Users className="w-5 h-5" />
              Your Role: <span className="text-emerald-400 capitalize">{user.role}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-300">
              {user.role === 'moderator' 
                ? "As a moderator, you can update issue statuses and manage community concerns."
                : "As a citizen, you can vote, report issues, and engage with the community."}
            </p>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}