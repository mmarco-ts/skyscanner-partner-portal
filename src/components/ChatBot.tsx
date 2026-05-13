import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Minimize2, Send, Plane } from 'lucide-react';
import { useSpotterAgent, SpotterMessage } from '@thoughtspot/visual-embed-sdk/react';
import '../lib/thoughtspot'; // Ensure SDK is initialized

interface TextMessage {
  id: string;
  type: 'user' | 'bot' | 'system';
  content: string;
  timestamp: Date;
}

interface SpotterResponseMessage {
  id: string;
  type: 'spotter';
  query: string;
  message: {
    worksheetId: string;
    convId: string;
    messageId: string;
    sessionId: string;
    genNo: number;
    acSessionId: string;
    acGenNo: number;
  };
  timestamp: Date;
}

type Message = TextMessage | SpotterResponseMessage;

// Keywords that indicate a data/analytical question
const DATA_QUESTION_KEYWORDS = [
  'show', 'display', 'chart', 'graph', 'compare', 'comparison',
  'how much', 'how many', 'what is the', 'what are the',
  'total', 'sum', 'average', 'avg', 'count', 'number of',
  'top', 'bottom', 'highest', 'lowest', 'best', 'worst',
  'by route', 'by airline', 'by destination', 'by country',
  'breakdown', 'distribution', 'trend', 'over time',
  'bookings', 'clicks', 'conversions', 'revenue',
  'flights', 'passengers', 'traffic', 'volume',
  'vs', 'versus', 'compared to', 'relative to',
  'percentage', 'ratio', 'proportion', '%',
  'list', 'rank', 'sort', 'order by',
  'per', 'each', 'all', 'every',
  'quarterly', 'monthly', 'yearly', 'annual', 'weekly', 'daily',
  'performance', 'metrics', 'kpi', 'statistics'
];

// Keywords that indicate a general/conversational question
const GENERAL_QUESTION_KEYWORDS = [
  'tell me about', 'explain', 'what does', 'what is',
  'describe', 'help me understand', 'can you explain',
  'why', 'how does this work', 'what should',
  'meaning of', 'definition', 'interpret',
  'suggest', 'recommend', 'advice', 'should i',
  'hello', 'hi', 'hey', 'thanks', 'thank you',
  'who', 'when was', 'where is'
];

// Classify if a question is a data question or general question
function classifyQuestion(question: string): { isDataQuestion: boolean; confidence: number } {
  const lowerQuestion = question.toLowerCase();
  
  let dataScore = 0;
  let generalScore = 0;
  
  for (const keyword of DATA_QUESTION_KEYWORDS) {
    if (lowerQuestion.includes(keyword)) {
      dataScore += 1;
    }
  }
  
  for (const keyword of GENERAL_QUESTION_KEYWORDS) {
    if (lowerQuestion.includes(keyword)) {
      generalScore += 1;
    }
  }
  
  if (lowerQuestion.match(/\d+/) || lowerQuestion.includes('£') || lowerQuestion.includes('$') || lowerQuestion.includes('€')) {
    dataScore += 1;
  }
  
  if (lowerQuestion.length < 15) {
    generalScore += 1;
  }
  
  const totalScore = dataScore + generalScore;
  const isDataQuestion = dataScore > generalScore;
  const confidence = totalScore > 0 ? Math.max(dataScore, generalScore) / totalScore : 0.5;
  
  return { isDataQuestion, confidence };
}

// Generate a text response for general questions
function generateTextResponse(question: string): string {
  const lowerQuestion = question.toLowerCase();
  
  // Greetings
  if (lowerQuestion.match(/^(hi|hello|hey|good morning|good afternoon)/)) {
    return "Hello! I'm your Skyscanner Partner Analytics assistant. I can help you explore your partnership performance data.\n\nTry asking me:\n• \"Show me bookings by route\"\n• \"What are the top performing destinations?\"\n• \"Compare conversion rates by market\"\n\nOr ask me to explain metrics and insights.";
  }
  
  // Thanks
  if (lowerQuestion.match(/(thanks|thank you|cheers)/)) {
    return "You're welcome! Let me know if you have any other questions about your partner performance data.";
  }
  
  // Explain data
  if (lowerQuestion.includes('tell me about') || lowerQuestion.includes('explain') || lowerQuestion.includes('what is')) {
    if (lowerQuestion.includes('data') || lowerQuestion.includes('dataset') || lowerQuestion.includes('portal')) {
      return "This Partner Portal provides comprehensive analytics for your Skyscanner partnership:\n\n✈️ **Booking Data**: Track bookings, revenue, and conversion rates\n🌍 **Route Analytics**: Performance by origin-destination pairs\n📊 **Market Insights**: Regional trends and market comparisons\n📈 **Trend Analysis**: Historical performance over time\n\nOur data covers 190+ countries and 1,200+ airline partners.\n\nTry asking a specific question like \"Show me top routes by revenue\" to see visualisations.";
    }
    if (lowerQuestion.includes('conversion') || lowerQuestion.includes('cvr')) {
      return "**Conversion Rate (CVR)** measures the percentage of clicks that result in completed bookings.\n\nFormula: Bookings ÷ Clicks × 100\n\nKey insights:\n• Average partner CVR: 3.2%\n• Top performers: 5-7%\n• Mobile typically 15-20% lower than desktop\n\nWant me to show your conversion data? Ask \"Show conversion rate by market\".";
    }
  }
  
  // Help
  if (lowerQuestion.includes('help') || lowerQuestion.includes('what can you do')) {
    return "I can help you with:\n\n📊 **Data Questions** - Ask me to show charts and comparisons:\n• \"Show me bookings by destination\"\n• \"What are the top performing routes?\"\n• \"Compare monthly revenue trends\"\n\n💡 **Insights** - Ask me to explain metrics:\n• \"What is conversion rate?\"\n• \"Explain the data in this portal\"\n• \"How do I improve performance?\"\n\n🔍 **Analysis** - Explore your partnership data:\n• \"Which markets are growing fastest?\"\n• \"Show underperforming routes\"";
  }
  
  // Performance questions
  if (lowerQuestion.includes('improve') || lowerQuestion.includes('better') || lowerQuestion.includes('optimise') || lowerQuestion.includes('optimize')) {
    return "To improve your partner performance, consider:\n\n📈 **Quick Wins**:\n• Optimize mobile experience (30% of traffic)\n• Focus on high-converting routes\n• Improve page load speed\n\n🎯 **Strategic Actions**:\n• Target growing markets (SEA, Middle East)\n• Increase inventory coverage\n• Implement dynamic pricing\n\n💡 **Analysis Tip**:\nAsk me \"Show conversion rate by device\" or \"Compare route performance\" to identify opportunities.\n\nWant me to show specific data to guide your optimization?";
  }
  
  // Default response
  return "I can help answer questions about your Skyscanner partnership performance.\n\nFor **data visualisations**, try:\n• \"Show bookings by month\"\n• \"Top 10 routes by revenue\"\n\nFor **explanations**, try:\n• \"What metrics should I track?\"\n• \"Explain conversion rates\"\n\nWhat would you like to know?";
}

export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chatMessagesRef = useRef<HTMLDivElement>(null);

  // Use the React hook for SpotterAgent
  const { sendMessage } = useSpotterAgent({
    worksheetId: '86a1d73a-9e2d-4377-bc69-db76746d10c0',
  });
  
  console.log('useSpotterAgent hook initialized, sendMessage:', typeof sendMessage);

  // Show welcome message when chat opens
  useEffect(() => {
    if (isOpen && !isMinimized && messages.length === 0) {
      setMessages([{
        id: 'welcome',
        type: 'bot',
        content: "Hello! I'm your Skyscanner Partner Analytics assistant. ✈️\n\nTry asking:\n• \"Show me bookings by destination\"\n• \"What are the top routes?\"\n• \"Compare conversion rates\"",
        timestamp: new Date(),
      }]);
    }
  }, [isOpen, isMinimized, messages.length]);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
    return () => clearTimeout(timeoutId);
  }, [messages]);

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isMinimized]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!inputValue.trim() || isLoading) return;
    
    const userMessage: TextMessage = {
      id: `user-${Date.now()}`,
      type: 'user',
      content: inputValue.trim(),
      timestamp: new Date(),
    };
    
    setMessages(prev => [...prev, userMessage]);
    const question = inputValue.trim();
    setInputValue('');
    setIsLoading(true);
    
    try {
      const { isDataQuestion, confidence } = classifyQuestion(question);
      console.log(`Question classified as ${isDataQuestion ? 'DATA' : 'GENERAL'} (confidence: ${confidence.toFixed(2)})`);
      
      if (isDataQuestion) {
        console.log('✅ Sending data question to SpotterAgent:', question);
        
        try {
          const result = await sendMessage(question);
          console.log('SpotterAgent result:', result);
          
          if (result.error) {
            console.error('SpotterAgent error:', result.error);
            // Fallback to text response on error
            const textResponse = generateTextResponse(question);
            const botMessage: TextMessage = {
              id: `bot-${Date.now()}`,
              type: 'bot',
              content: `I couldn't query the data: ${result.error}\n\n${textResponse}`,
              timestamp: new Date(),
            };
            setMessages(prev => [...prev, botMessage]);
          } else if (result.message) {
            // Success - add spotter message
            const spotterMessage: SpotterResponseMessage = {
              id: `spotter-${Date.now()}`,
              type: 'spotter',
              query: result.query || question,
              message: result.message,
              timestamp: new Date(),
            };
            setMessages(prev => [...prev, spotterMessage]);
          } else {
            // No message returned - provide text response instead
            const textResponse = generateTextResponse(question);
            const botMessage: TextMessage = {
              id: `bot-${Date.now()}`,
              type: 'bot',
              content: textResponse,
              timestamp: new Date(),
            };
            setMessages(prev => [...prev, botMessage]);
          }
        } catch (spotterError: unknown) {
          console.error('SpotterAgent error:', spotterError);
          // Fallback to text response on any error
          const errorMsg = spotterError instanceof Error ? spotterError.message : 'Unknown error';
          const textResponse = generateTextResponse(question);
          const botMessage: TextMessage = {
            id: `bot-${Date.now()}`,
            type: 'bot',
            content: `Sorry, I couldn't query the data (${errorMsg}).\n\n${textResponse}`,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, botMessage]);
        }
      } else {
        console.log('Using text response for general question');
        const textResponse = generateTextResponse(question);
        const botMessage: TextMessage = {
          id: `bot-${Date.now()}`,
          type: 'bot',
          content: textResponse,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, botMessage]);
      }
    } catch (error) {
      console.error('Error processing message:', error);
      const errorMessage: TextMessage = {
        id: `error-${Date.now()}`,
        type: 'system',
        content: 'Sorry, something went wrong. Please try again.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggle = () => {
    if (isMinimized) {
      setIsMinimized(false);
    } else {
      setIsOpen(!isOpen);
    }
  };

  const handleMinimize = () => {
    setIsMinimized(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    setIsMinimized(false);
    setMessages([]);
  };

  const renderMessageContent = (content: string) => {
    const parts = content.split('\n');
    
    return parts.map((part, index) => {
      let formatted = part.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      if (formatted.startsWith('• ') || formatted.startsWith('- ')) {
        formatted = `<span style="display: block; padding-left: 8px;">${formatted}</span>`;
      }
      
      return (
        <span 
          key={index} 
          dangerouslySetInnerHTML={{ __html: formatted }}
          style={{ display: 'block', marginBottom: part === '' ? '8px' : '2px' }}
        />
      );
    });
  };

  return (
    <>
      {/* Chat Panel */}
      {isOpen && !isMinimized && (
        <div className="chatbot-panel">
          <div className="chatbot-header">
            <div className="chatbot-title">
              <Plane size={18} />
              <span>Partner Analytics Assistant</span>
            </div>
            <div className="chatbot-actions">
              <button 
                className="chatbot-action-btn" 
                onClick={handleMinimize}
                aria-label="Minimize"
              >
                <Minimize2 size={16} />
              </button>
              <button 
                className="chatbot-action-btn" 
                onClick={handleClose}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
          </div>
          
          {/* Messages Area */}
          <div className="chatbot-messages" ref={chatMessagesRef}>
            {messages.map((message) => {
              if (message.type === 'spotter') {
                // Render SpotterMessage component for data responses
                return (
                  <div key={message.id} className="chatbot-message bot spotter-response">
                    <div className="chatbot-bubble bot spotter-intro">
                      <span>Here's what I found for: "{message.query}"</span>
                    </div>
                    <div className="spotter-message-container">
                      <SpotterMessage 
                        message={message.message}
                        query={message.query}
                      />
                    </div>
                  </div>
                );
              }
              
              // Regular text message
              return (
                <div
                  key={message.id}
                  data-message-id={message.id}
                  className={`chatbot-message ${message.type}`}
                >
                  <div className={`chatbot-bubble ${message.type}`}>
                    {renderMessageContent(message.content)}
                  </div>
                </div>
              );
            })}
            
            {isLoading && (
              <div className="chatbot-message bot">
                <div className="chatbot-bubble bot">
                  <div className="chatbot-typing">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>
          
          {/* Input Area */}
          <form className="chatbot-input-area" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about your partner data..."
              disabled={isLoading}
              className="chatbot-input"
            />
            <button 
              type="submit" 
              disabled={!inputValue.trim() || isLoading}
              className="chatbot-send-btn"
            >
              <Send size={18} />
            </button>
          </form>
          
        </div>
      )}

      {/* Floating Button */}
      <button 
        className={`chatbot-fab ${isOpen && !isMinimized ? 'active' : ''}`}
        onClick={handleToggle}
        aria-label="Open Partner Analytics Assistant"
      >
        {isOpen && !isMinimized ? (
          <X size={24} />
        ) : (
          <>
            <MessageCircle size={24} />
            {!isOpen && <span className="chatbot-fab-badge">AI</span>}
          </>
        )}
      </button>
    </>
  );
}
