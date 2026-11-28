import { 
  Laptop, Smartphone, Monitor, Sparkles, Zap 
} from 'lucide-react';
import './device-showcase.css';

export default function DeviceShowcaseSection() {
  // Real images uploaded by user in /gallery and /
  const dashboardImg = '/gallery/dashboard-preview.png';
  const laptopImg = '/laptopimage.png';
  const leadsDesktopImg = '/gallery/leads-desktop-preview.png';
  const mobileImg = '/gallery/leads-mobile-preview.png';

  return (
    <section className="gm-showcase-section" id="workspace-showcase" aria-labelledby="gm-showcase-title">
      {/* Section Header */}
      <div className="gm-showcase-header">
        <div className="gm-showcase-badge">
          <Sparkles size={14} />
          <span>Cross-Platform Workspace</span>
        </div>
        <h2 id="gm-showcase-title">
          Manage everything from <span>any screen</span>, anywhere.
        </h2>
        <p>
          Experience your real CRM pipeline, sales tracking, and bookings synchronized in real time across desktop, laptop, tablet, and mobile.
        </p>
      </div>

      {/* Multi-Device Stage (Matching the Reference Mockup Composition) */}
      <div className="gm-stage-wrapper">
        <div className="gm-stage-canvas">
          {/* Floor Radial Shadow */}
          <div className="gm-floor-shadow" aria-hidden="true" />

          {/* 1. Desktop Monitor (Center / Background) */}
          <div 
            className="gm-device gm-desktop-monitor"
            title="GrowMe CRM - Desktop Dashboard"
          >
            <div className="gm-monitor-frame">
              <div className="gm-monitor-cam" />
              <div className="gm-monitor-screen">
                <img 
                  src={dashboardImg} 
                  alt="GrowMe CRM Real Desktop Dashboard" 
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = laptopImg; }}
                />
                <div className="gm-screen-gloss" />
              </div>
            </div>
            <div className="gm-monitor-stand" />
            <div className="gm-monitor-base" />
          </div>

          {/* 2. Tablet / iPad (Right Side) */}
          <div 
            className="gm-device gm-tablet"
            title="GrowMe CRM - Tablet View"
          >
            <div className="gm-tablet-frame">
              <div className="gm-tablet-cam" />
              <div className="gm-tablet-screen">
                <img 
                  src="/tabviewimage.png" 
                  alt="GrowMe CRM Tablet View" 
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = leadsDesktopImg; }}
                />
                <div className="gm-screen-gloss" />
              </div>
            </div>
          </div>

          {/* 3. Laptop / MacBook (Bottom-Left Foreground) */}
          <div 
            className="gm-device gm-laptop"
            title="GrowMe CRM - Laptop View"
          >
            <div className="gm-laptop-lid">
              <div className="gm-laptop-cam" />
              <div className="gm-laptop-screen">
                <img 
                  src={leadsDesktopImg} 
                  alt="GrowMe CRM Leads Management" 
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = laptopImg; }}
                />
                <div className="gm-screen-gloss" />
              </div>
            </div>
            <div className="gm-laptop-base">
              <div className="gm-laptop-notch" />
            </div>
          </div>

          {/* 4. Mobile / iPhone (Front Center-Right Foreground) */}
          <div 
            className="gm-device gm-phone-device"
            title="GrowMe CRM - Mobile Leads on the Go"
          >
            <div className="gm-phone-frame">
              <div className="gm-phone-island" />
              <div className="gm-phone-screen">
                <img 
                  src={mobileImg} 
                  alt="GrowMe CRM Mobile Interface" 
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = '/mobileviewimage.png'; }}
                />
                <div className="gm-screen-gloss" />
              </div>
              <div className="gm-phone-bar" />
            </div>
          </div>
        </div>
      </div>

      {/* Feature Highlights Grid */}
      <div className="gm-showcase-highlights">
        <div className="gm-highlight-card">
          <div className="gm-highlight-icon">
            <Monitor size={22} />
          </div>
          <div className="gm-highlight-info">
            <h3>Desktop Control Center</h3>
            <p>Comprehensive overview of pipeline stages, revenue analytics, and team productivity in high resolution.</p>
          </div>
        </div>

        <div className="gm-highlight-card">
          <div className="gm-highlight-icon">
            <Smartphone size={22} />
          </div>
          <div className="gm-highlight-info">
            <h3>Mobile Agility</h3>
            <p>Instant push alerts, fast enquiry response times, and full lead qualification right from your pocket.</p>
          </div>
        </div>

        <div className="gm-highlight-card">
          <div className="gm-highlight-icon">
            <Zap size={22} />
          </div>
          <div className="gm-highlight-info">
            <h3>Live Cloud Synchronization</h3>
            <p>Every lead update, follow-up note, and payment syncs instantly across your entire team in real time.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
