import { useEffect, useState } from "react";
import axios from "axios";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from "recharts";
import { toast } from "sonner";
import { Vote, CheckCircle } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Elections({ user, onLogout }) {
  const [candidates, setCandidates] = useState([]);
  const [voteResults, setVoteResults] = useState([]);
  const [hasVoted, setHasVoted] = useState(false);
  const [votedFor, setVotedFor] = useState(null);
  const [ws, setWs] = useState(null);

  useEffect(() => {
    fetchData();
    
    // WebSocket connection
    const wsUrl = BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://');
    const websocket = new WebSocket(`${wsUrl}/ws`);
    
    websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'vote_update') {
        setVoteResults(message.data);
      }
    };
    
    setWs(websocket);
    
    return () => {
      if (websocket) websocket.close();
    };
  }, []);

  // Trigger window resize when data loads to fix chart rendering
  useEffect(() => {
    if (voteResults && voteResults.length > 0) {
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 100);
    }
  }, [voteResults]);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [candidatesRes, votesRes, voteCheckRes] = await Promise.all([
        axios.get(`${API}/candidates`, config),
        axios.get(`${API}/votes`, config),
        axios.get(`${API}/votes/check`, config)
      ]);
      
      setCandidates(candidatesRes.data);
      setVoteResults(votesRes.data);
      setHasVoted(voteCheckRes.data.has_voted);
      setVotedFor(voteCheckRes.data.candidate_id);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const handleVote = async (candidateId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API}/votes`,
        { candidate_id: candidateId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success('Vote cast successfully!');
      setHasVoted(true);
      setVotedFor(candidateId);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to cast vote');
    }
  };

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'];

  return (
    <Layout user={user} onLogout={onLogout} active="elections">
      <div className="space-y-6" data-testid="elections-page">
        <div>
          <h1 className="text-4xl font-bold text-white mb-2" style={{fontFamily: 'Space Grotesk'}}>VoteSafe Election</h1>
          <p className="text-slate-400">Cast your vote and watch the results update in real-time</p>
        </div>

        {/* Voting Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold text-white" style={{fontFamily: 'Space Grotesk'}}>Candidates</h2>
            {candidates.map((candidate) => (
              <Card
                key={candidate.id}
                className={`bg-slate-800/50 border-slate-700 backdrop-blur-sm hover:bg-slate-800/70 transition-all ${
                  votedFor === candidate.id ? 'ring-2 ring-emerald-500' : ''
                }`}
                data-testid={`candidate-card-${candidate.id}`}
              >
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-white flex items-center gap-2">
                        {candidate.name}
                        {votedFor === candidate.id && (
                          <CheckCircle className="w-5 h-5 text-emerald-500" data-testid="voted-indicator" />
                        )}
                      </CardTitle>
                      <CardDescription className="text-emerald-400">{candidate.party}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-300 mb-4">{candidate.description}</p>
                  <Button
                    onClick={() => handleVote(candidate.id)}
                    disabled={hasVoted}
                    className={`w-full ${
                      hasVoted
                        ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                    data-testid={`vote-btn-${candidate.id}`}
                  >
                    {hasVoted ? 'Already Voted' : 'Vote'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Results Chart */}
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold text-white" style={{fontFamily: 'Space Grotesk'}}>Live Results</h2>
            
            <Card className="bg-slate-800/50 border-slate-700 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Vote Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ width: '100%', height: 300, minHeight: 300 }}>
                  <ResponsiveContainer key={voteResults.length}>
                    <BarChart data={voteResults} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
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
                        {voteResults.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Pie Chart */}
            <Card className="bg-slate-800/50 border-slate-700 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-white">Vote Percentage</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ width: '100%', height: 280, minHeight: 280 }}>
                  <ResponsiveContainer key={`pie-${voteResults.length}`}>
                    <PieChart>
                      <Pie
                        data={voteResults}
                        dataKey="vote_count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {voteResults.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          border: '1px solid #334155',
                          borderRadius: '8px',
                          color: '#f1f5f9'
                        }}
                      />
                      <Legend
                        wrapperStyle={{ color: '#f1f5f9' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}