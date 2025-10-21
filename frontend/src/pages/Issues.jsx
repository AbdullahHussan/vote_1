import { useEffect, useState } from "react";
import axios from "axios";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, ThumbsUp, MessageSquare, Clock, CheckCircle2, AlertCircle } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Issues({ user, onLogout }) {
  const [issues, setIssues] = useState([]);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [comments, setComments] = useState([]);
  const [ws, setWs] = useState(null);
  const [open, setOpen] = useState(false);
  const [commentDialogOpen, setCommentDialogOpen] = useState(false);

  useEffect(() => {
    fetchIssues();
    
    // WebSocket connection
    const wsUrl = BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://');
    const websocket = new WebSocket(`${wsUrl}/ws`);
    
    websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'issue_created' || message.type === 'issue_updated') {
        fetchIssues();
      } else if (message.type === 'issue_upvoted') {
        setIssues(prev => prev.map(issue => 
          issue.id === message.data.issue_id 
            ? { ...issue, upvotes: message.data.upvotes }
            : issue
        ));
      } else if (message.type === 'comment_added' && selectedIssue?.id === message.data.issue_id) {
        fetchComments(message.data.issue_id);
      }
    };
    
    setWs(websocket);
    
    return () => {
      if (websocket) websocket.close();
    };
  }, []);

  const fetchIssues = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/issues`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setIssues(response.data);
    } catch (error) {
      console.error('Error fetching issues:', error);
    }
  };

  const fetchComments = async (issueId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/issues/${issueId}/comments`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setComments(response.data);
    } catch (error) {
      console.error('Error fetching comments:', error);
    }
  };

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API}/issues`,
        {
          title: formData.get('title'),
          description: formData.get('description'),
          category: formData.get('category')
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success('Issue created successfully!');
      setOpen(false);
      e.target.reset();
    } catch (error) {
      toast.error('Failed to create issue');
    }
  };

  const handleUpdateStatus = async (issueId, newStatus) => {
    try {
      const token = localStorage.getItem('token');
      await axios.patch(
        `${API}/issues/${issueId}`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Status updated!');
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleUpvote = async (issueId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API}/issues/${issueId}/upvote`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (error) {
      toast.error('Failed to upvote');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API}/issues/${selectedIssue.id}/comments`,
        { comment: formData.get('comment') },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success('Comment added!');
      e.target.reset();
      fetchComments(selectedIssue.id);
    } catch (error) {
      toast.error('Failed to add comment');
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Pending': return <Clock className="w-4 h-4" />;
      case 'In Progress': return <AlertCircle className="w-4 h-4" />;
      case 'Resolved': return <CheckCircle2 className="w-4 h-4" />;
      default: return null;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Pending': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50';
      case 'In Progress': return 'bg-blue-500/20 text-blue-400 border-blue-500/50';
      case 'Resolved': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50';
      default: return 'bg-slate-500/20 text-slate-400 border-slate-500/50';
    }
  };

  return (
    <Layout user={user} onLogout={onLogout} active="issues">
      <div className="space-y-6" data-testid="issues-page">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2" style={{fontFamily: 'Space Grotesk'}}>Public Issues</h1>
            <p className="text-slate-400">Report and track community concerns</p>
          </div>
          
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-emerald-600 hover:bg-emerald-700" data-testid="create-issue-btn">
                <Plus className="w-4 h-4 mr-2" />
                Report Issue
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-slate-800 border-slate-700">
              <DialogHeader>
                <DialogTitle className="text-white">Report New Issue</DialogTitle>
                <DialogDescription className="text-slate-400">
                  Share a concern or suggestion with the community
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateIssue} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title" className="text-slate-300">Title</Label>
                  <Input
                    id="title"
                    name="title"
                    required
                    className="bg-slate-700/50 border-slate-600 text-white"
                    data-testid="issue-title-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description" className="text-slate-300">Description</Label>
                  <Textarea
                    id="description"
                    name="description"
                    required
                    rows={4}
                    className="bg-slate-700/50 border-slate-600 text-white"
                    data-testid="issue-description-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category" className="text-slate-300">Category</Label>
                  <select
                    id="category"
                    name="category"
                    className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-md text-white"
                    data-testid="issue-category-select"
                  >
                    <option value="general">General</option>
                    <option value="infrastructure">Infrastructure</option>
                    <option value="safety">Safety</option>
                    <option value="environment">Environment</option>
                    <option value="education">Education</option>
                  </select>
                </div>
                <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" data-testid="submit-issue-btn">
                  Submit Issue
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Issues List */}
        <div className="grid gap-4">
          {issues.map((issue) => (
            <Card key={issue.id} className="bg-slate-800/50 border-slate-700 backdrop-blur-sm hover:bg-slate-800/70 transition-colors" data-testid={`issue-card-${issue.id}`}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <CardTitle className="text-white mb-2">{issue.title}</CardTitle>
                    <div className="flex gap-2 mb-2">
                      <Badge className={getStatusColor(issue.status)}>
                        {getStatusIcon(issue.status)}
                        <span className="ml-1">{issue.status}</span>
                      </Badge>
                      <Badge className="bg-slate-700/50 text-slate-300 border-slate-600">
                        {issue.category}
                      </Badge>
                    </div>
                    <CardDescription className="text-slate-400">
                      By {issue.username} • {new Date(issue.created_at).toLocaleDateString()}
                    </CardDescription>
                  </div>
                  
                  {user.role === 'moderator' && (
                    <Select onValueChange={(value) => handleUpdateStatus(issue.id, value)}>
                      <SelectTrigger className="w-40 bg-slate-700/50 border-slate-600 text-white" data-testid={`status-select-${issue.id}`}>
                        <SelectValue placeholder="Change status" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-800 border-slate-700">
                        <SelectItem value="Pending">Pending</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Resolved">Resolved</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-slate-300 mb-4">{issue.description}</p>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleUpvote(issue.id)}
                    className="bg-slate-700/50 border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-emerald-400"
                    data-testid={`upvote-btn-${issue.id}`}
                  >
                    <ThumbsUp className="w-4 h-4 mr-1" />
                    {issue.upvotes || 0}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedIssue(issue);
                      setCommentDialogOpen(true);
                      fetchComments(issue.id);
                    }}
                    className="bg-slate-700/50 border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-blue-400"
                    data-testid={`comment-btn-${issue.id}`}
                  >
                    <MessageSquare className="w-4 h-4 mr-1" />
                    {issue.comment_count || 0}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Comments Dialog */}
      <Dialog open={commentDialogOpen} onOpenChange={setCommentDialogOpen}>
        <DialogContent className="bg-slate-800 border-slate-700 max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white">{selectedIssue?.title}</DialogTitle>
            <DialogDescription className="text-slate-400">
              {selectedIssue?.description}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {comments.map((comment) => (
              <div key={comment.id} className="bg-slate-700/30 rounded-lg p-3">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-emerald-400 font-medium">{comment.username}</span>
                  <span className="text-xs text-slate-500">
                    {new Date(comment.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-slate-300">{comment.comment}</p>
              </div>
            ))}
          </div>
          
          <form onSubmit={handleAddComment} className="space-y-3">
            <Textarea
              name="comment"
              placeholder="Add a comment..."
              required
              className="bg-slate-700/50 border-slate-600 text-white"
              data-testid="comment-input"
            />
            <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" data-testid="submit-comment-btn">
              Post Comment
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}