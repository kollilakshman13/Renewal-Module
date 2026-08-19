<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>New Internal Ticket — Static Mockup</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css">
<style>
  :root{
    --tkt-indigo:#3b7ef8;
    --tkt-indigo-dark:#2f4de0;
    --tkt-bg:#f5f7fb;
    --tkt-border:#e6e9f2;
    --tkt-text:#1c2333;
    --tkt-muted:#8a91a3;
  }
  *{box-sizing:border-box;margin:0;padding:0;}
  body{
    font-family:'DM Sans',sans-serif;
    background:var(--tkt-bg);
    padding:40px;
    display:flex;
    justify-content:center;
  }
  .tkt-form-card{
    background:#fff;
    border:1px solid var(--tkt-border);
    border-radius:16px;
    width:100%;
    max-width:760px;
    box-shadow:0 4px 16px rgba(30,40,70,0.06);
    overflow:hidden;
  }
  .tkt-form-header{
    padding:24px 28px;
    background:linear-gradient(135deg,var(--tkt-indigo),var(--tkt-indigo-dark));
    color:#fff;
    display:flex;
    align-items:center;
    justify-content:space-between;
  }
  .tkt-form-header-left{display:flex;align-items:center;gap:12px;}
  .tkt-form-header .ti{font-size:22px;}
  .tkt-form-header h1{
    font-family:'Syne',sans-serif;
    font-size:19px;
    font-weight:700;
  }
  .tkt-form-header p{
    font-size:12.5px;
    opacity:0.85;
    margin-top:2px;
  }
  .tkt-ticket-id{
    font-family:'Syne',sans-serif;
    font-size:13px;
    font-weight:700;
    background:rgba(255,255,255,0.16);
    padding:6px 12px;
    border-radius:7px;
    letter-spacing:0.03em;
  }
  .tkt-section{
    padding:22px 28px;
    border-bottom:1px solid var(--tkt-border);
  }
  .tkt-section:last-of-type{border-bottom:none;}
  .tkt-section-title{
    display:flex;
    align-items:center;
    gap:8px;
    margin-bottom:16px;
  }
  .tkt-section-title .ti{
    font-size:15px;
    color:var(--tkt-indigo);
    width:26px;height:26px;
    border-radius:7px;
    background:rgba(59,126,248,0.1);
    display:flex;align-items:center;justify-content:center;
  }
  .tkt-section-title h2{
    font-family:'Syne',sans-serif;
    font-size:14px;
    font-weight:700;
    color:var(--tkt-text);
    text-transform:uppercase;
    letter-spacing:0.02em;
  }
  .tkt-grid{
    display:grid;
    grid-template-columns:1fr 1fr;
    gap:16px 16px;
  }
  .tkt-grid-3{grid-template-columns:1fr 1fr 1fr;}
  .tkt-field{
    display:flex;
    flex-direction:column;
    gap:6px;
  }
  .tkt-field.tkt-full{grid-column:1 / -1;}
  .tkt-field label{
    font-size:12.5px;
    font-weight:600;
    color:var(--tkt-text);
  }
  .tkt-field label .tkt-req{color:var(--tkt-indigo-dark);}
  .tkt-field input,
  .tkt-field select,
  .tkt-field textarea{
    font-family:'DM Sans',sans-serif;
    font-size:13.5px;
    color:var(--tkt-text);
    border:1px solid var(--tkt-border);
    border-radius:8px;
    padding:10px 12px;
    background:#fbfcfe;
    outline:none;
    transition:border-color .15s;
  }
  .tkt-field input:disabled{
    color:var(--tkt-muted);
    background:#f1f3f8;
  }
  .tkt-field input:focus,
  .tkt-field select:focus,
  .tkt-field textarea:focus{
    border-color:var(--tkt-indigo);
    background:#fff;
  }
  .tkt-field textarea{
    resize:vertical;
    min-height:70px;
  }
  .tkt-tagrow{display:flex;gap:8px;flex-wrap:wrap;}
  .tkt-tagrow span{
    flex:1;min-width:80px;text-align:center;padding:8px 0;
    border:1px solid var(--tkt-border);
    border-radius:8px;font-size:12.5px;font-weight:600;
    color:var(--tkt-muted);cursor:pointer;
  }
  .tkt-priority .tkt-active-low{border-color:#4caf50;color:#4caf50;background:rgba(76,175,80,0.08);}
  .tkt-priority .tkt-active-med{border-color:#f5a623;color:#f5a623;background:rgba(245,166,35,0.08);}
  .tkt-priority .tkt-active-high{border-color:#e5484d;color:#e5484d;background:rgba(229,72,77,0.08);}
  .tkt-priority .tkt-active-crit{border-color:#9c1c22;color:#9c1c22;background:rgba(156,28,34,0.08);}

  .tkt-status-track{
    display:flex;
    align-items:center;
    gap:0;
  }
  .tkt-status-step{
    flex:1;
    text-align:center;
    padding:9px 4px;
    font-size:11.5px;
    font-weight:600;
    color:var(--tkt-muted);
    background:#f1f3f8;
    position:relative;
  }
  .tkt-status-step:first-child{border-radius:8px 0 0 8px;}
  .tkt-status-step:last-child{border-radius:0 8px 8px 0;}
  .tkt-status-step.tkt-status-active{
    background:var(--tkt-indigo);
    color:#fff;
  }

  .tkt-dropzone{
    border:1.5px dashed var(--tkt-border);
    border-radius:10px;
    padding:26px;
    text-align:center;
    color:var(--tkt-muted);
    font-size:13px;
    background:#fbfcfe;
    cursor:pointer;
  }
  .tkt-dropzone .ti{
    font-size:24px;
    color:var(--tkt-indigo);
    display:block;
    margin-bottom:8px;
  }
  .tkt-dropzone strong{color:var(--tkt-text);}

  .tkt-form-footer{
    padding:20px 28px 26px;
    display:flex;
    justify-content:flex-end;
    gap:10px;
  }
  .tkt-btn{
    font-family:'DM Sans',sans-serif;
    font-size:13.5px;
    font-weight:600;
    padding:10px 20px;
    border-radius:8px;
    cursor:pointer;
    border:1px solid var(--tkt-border);
  }
  .tkt-btn-cancel{background:#fff;color:var(--tkt-muted);}
  .tkt-btn-submit{background:var(--tkt-indigo);border:1px solid var(--tkt-indigo);color:#fff;}
</style>
</head>
<body>

<div class="tkt-form-card">

  <div class="tkt-form-header">
    <div class="tkt-form-header-left">
      <i class="ti ti-ticket"></i>
      <div>
        <h1>New Internal Ticket</h1>
        <p>Raise an issue for an internal team or department</p>
      </div>
    </div>
    <div class="tkt-ticket-id">#INT-00482</div>
  </div>

  <!-- 1. Basic Ticket Information -->
  <div class="tkt-section">
    <div class="tkt-section-title">
      <span class="ti ti-file-text"></span>
      <h2>Basic Ticket Information</h2>
    </div>
    <div class="tkt-grid">
      <div class="tkt-field">
        <label>Ticket ID</label>
        <input type="text" value="INT-00482" disabled>
      </div>
      <div class="tkt-field">
        <label>Type <span class="tkt-req">*</span></label>
        <select>
          <option>Incident</option>
          <option>Service Request</option>
          <option>Change Request</option>
          <option>Problem</option>
        </select>
      </div>
      <div class="tkt-field tkt-full">
        <label>Title / Summary <span class="tkt-req">*</span></label>
        <input type="text" placeholder="e.g. VPN not connecting from home network">
      </div>
      <div class="tkt-field tkt-full">
        <label>Description</label>
        <textarea placeholder="Describe the issue in detail..."></textarea>
      </div>
      <div class="tkt-field">
        <label>Category</label>
        <select>
          <option>IT</option>
          <option>HR</option>
          <option>Finance</option>
          <option>Facilities</option>
        </select>
      </div>
      <div class="tkt-field">
        <label>Subcategory</label>
        <select>
          <option>Network</option>
          <option>Hardware</option>
          <option>Software</option>
          <option>Access Request</option>
        </select>
      </div>
    </div>
  </div>

  <!-- 2. Requester Information -->
  <div class="tkt-section">
    <div class="tkt-section-title">
      <span class="ti ti-user"></span>
      <h2>Requester Information</h2>
    </div>
    <div class="tkt-grid">
      <div class="tkt-field">
        <label>Requester Name <span class="tkt-req">*</span></label>
        <input type="text" placeholder="Employee name" value="Jhansi">
      </div>
      <div class="tkt-field">
        <label>Employee ID</label>
        <input type="text" placeholder="e.g. EMP-1042">
      </div>
      <div class="tkt-field">
        <label>Department</label>
        <select>
          <option>IT</option>
          <option>HR</option>
          <option>Finance</option>
          <option>Admin</option>
          <option>Sales</option>
        </select>
      </div>
      <div class="tkt-field">
        <label>Location / Office</label>
        <input type="text" placeholder="e.g. Hyderabad Office">
      </div>
      <div class="tkt-field">
        <label>Email Address</label>
        <input type="email" placeholder="name@company.com">
      </div>
      <div class="tkt-field">
        <label>Phone Number</label>
        <input type="text" placeholder="+91 98765 43210">
      </div>
    </div>
  </div>

  <!-- 3. Priority & Impact -->
  <div class="tkt-section">
    <div class="tkt-section-title">
      <span class="ti ti-alert-triangle"></span>
      <h2>Priority &amp; Impact</h2>
    </div>
    <div class="tkt-grid">
      <div class="tkt-field tkt-full">
        <label>Priority</label>
        <div class="tkt-tagrow tkt-priority">
          <span class="tkt-active-low">Low</span>
          <span class="tkt-active-med">Medium</span>
          <span class="tkt-active-high">High</span>
          <span class="tkt-active-crit">Critical</span>
        </div>
      </div>
      <div class="tkt-field">
        <label>Impact</label>
        <select>
          <option>Single User</option>
          <option>Team</option>
          <option>Organization-wide</option>
        </select>
      </div>
      <div class="tkt-field">
        <label>Urgency</label>
        <select>
          <option>Low</option>
          <option>Medium</option>
          <option>High</option>
        </select>
      </div>
      <div class="tkt-field tkt-full">
        <label>Business Impact Description</label>
        <textarea placeholder="Describe how this affects business operations..."></textarea>
      </div>
    </div>
  </div>

  <!-- 4. Status Tracking -->
  <div class="tkt-section">
    <div class="tkt-section-title">
      <span class="ti ti-progress"></span>
      <h2>Status Tracking</h2>
    </div>
    <div class="tkt-status-track">
      <div class="tkt-status-step tkt-status-active">New</div>
      <div class="tkt-status-step">Open</div>
      <div class="tkt-status-step">In Progress</div>
      <div class="tkt-status-step">Pending</div>
      <div class="tkt-status-step">Resolved</div>
      <div class="tkt-status-step">Closed</div>
    </div>
  </div>

  <!-- 5. Issue Details -->
  <div class="tkt-section">
    <div class="tkt-section-title">
      <span class="ti ti-server-2"></span>
      <h2>Issue Details</h2>
    </div>
    <div class="tkt-grid">
      <div class="tkt-field">
        <label>Affected Application/System</label>
        <input type="text" placeholder="e.g. ERP/CRM, Email, VPN">
      </div>
      <div class="tkt-field">
        <label>Asset/Device Information</label>
        <input type="text" placeholder="e.g. Laptop / Printer / Server ID">
      </div>
      <div class="tkt-field tkt-full">
        <label>Error Message</label>
        <input type="text" placeholder="Paste exact error text if available">
      </div>
      <div class="tkt-field tkt-full">
        <label>Steps to Reproduce</label>
        <textarea placeholder="1. ...&#10;2. ...&#10;3. ..."></textarea>
      </div>
      <div class="tkt-field tkt-full">
        <label>Attachments / Screenshots</label>
        <div class="tkt-dropzone">
          <span class="ti ti-cloud-upload"></span>
          <strong>Click to upload</strong> or drag and drop<br>
          Screenshot, log file, or document (max 10MB)
        </div>
      </div>
    </div>
  </div>

  <div class="tkt-form-footer">
    <div class="tkt-btn tkt-btn-cancel">Cancel</div>
    <div class="tkt-btn tkt-btn-submit">Create Ticket</div>
  </div>

</div>

</body>
</html>