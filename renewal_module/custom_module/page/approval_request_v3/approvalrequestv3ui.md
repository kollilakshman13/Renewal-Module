<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Approvals list view</title>
<script src="./vendor/react.js"></script>
<script src="./vendor/react-dom.js"></script>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&amp;family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&amp;display=swap">
<style>
body{margin:0;font-family:"DM Sans",system-ui,sans-serif;background:#ffffff;color:#161a33}
button{font-family:inherit}
</style>
</helmet>
<div style="width: 1440px; height: 1000px; box-sizing: border-box; display: flex; flex-direction: column; background: #ffffff; font-family: 'DM Sans', system-ui, sans-serif">
<div style="padding: 22px 36px 18px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #dde2f3">
<div style="display: flex; align-items: center; gap: 14px">
<div style="width: 44px; height: 44px; border-radius: 12px; background: #3b7ef8; display: flex; align-items: center; justify-content: center">
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3l8 -8"></path><path d="M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"></path></svg>
</div>
<div>
<div style="font-family: Syne, sans-serif; font-size: 26px; font-weight: 700; letter-spacing: -0.3px">Approvals</div>
<div style="font-size: 13px; color: #5b6180">Every request in one table, filter and act in bulk</div>
</div>
</div>
<div style="display: flex; align-items: center; gap: 12px">
<div style="display: flex; gap: 4px; background: #f6f7fb; padding: 4px; border-radius: 10px">
<span style="display: flex; align-items: center; gap: 6px; border-radius: 8px; padding: 7px 14px; font-size: 13px; font-weight: 600; background: transparent; color: #5b6180"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5b6180" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h6v8h-6z"></path><path d="M4 16h6v4h-6z"></path><path d="M14 12h6v8h-6z"></path><path d="M14 4h6v4h-6z"></path></svg>Dashboard</span>
<span style="display: flex; align-items: center; gap: 6px; border-radius: 8px; padding: 7px 14px; font-size: 13px; font-weight: 600; background: #ffffff; color: #1d2b86; box-shadow: 0 1px 3px rgba(29,43,134,0.18)"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1d2b86" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11"></path><path d="M9 12h11"></path><path d="M9 18h11"></path><path d="M5 6v.01"></path><path d="M5 12v.01"></path><path d="M5 18v.01"></path></svg>List</span>
<span style="display: flex; align-items: center; gap: 6px; border-radius: 8px; padding: 7px 14px; font-size: 13px; font-weight: 600; background: transparent; color: #5b6180"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5b6180" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M9 13h6"></path><path d="M9 17h4"></path></svg>Detail</span>
</div>
<div style="display: flex; align-items: center; gap: 8px; background: #f6f7fb; border: 1px solid #dde2f3; border-radius: 10px; padding: 0 14px; height: 40px; width: 260px; color: #8a90ad; font-size: 14px">
<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"></circle><path d="M21 21l-6 -6"></path></svg>Search customer, ID or person
</div>
</div>
</div>

<div style="padding: 0 36px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #dde2f3">
<div style="display: flex; gap: 6px">
<sc-for list="{{tabs}}" as="t" hint-placeholder-count="4">
<span style="{{t.style}}"><span style="{{t.dot}}"></span>{{t.label}}<span style="{{t.countStyle}}">{{t.count}}</span></span>
</sc-for>
</div>
<div style="display: flex; gap: 6px; background: #f6f7fb; padding: 4px; border-radius: 10px; font-size: 13px; font-weight: 600">
<span style="padding: 7px 14px; border-radius: 8px; background: #ffffff; color: #1d2b86; box-shadow: 0 1px 3px rgba(29,43,134,0.18)">Pending</span>
<span style="padding: 7px 14px; color: #5b6180">Approved</span><span style="padding: 7px 14px; color: #5b6180">Rejected</span><span style="padding: 7px 14px; color: #5b6180">All</span>
</div>
</div>

<div style="padding: 16px 36px; display: flex; align-items: center; gap: 10px; background: #f8f9fe; border-bottom: 1px solid #eef1fb">
<sc-for list="{{filters}}" as="f" hint-placeholder-count="4">
<span style="display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; border: 1px solid #dde2f3; border-radius: 10px; background: #ffffff; font-size: 13px; color: #2a3050">{{f}}
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg></span>
</sc-for>
<span style="font-size: 13px; color: #8a90ad; margin-left: 6px">Showing 15 pending requests</span>
<span style="margin-left: auto; display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px; border: 1px solid #dde2f3; border-radius: 10px; background: #ffffff; font-size: 13px; font-weight: 600; color: #2a3050">
<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2a3050" stroke-width="2" stroke-linecap="round"><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2"></path><path d="M7 11l5 5l5 -5"></path><path d="M12 4v12"></path></svg>Export</span>
</div>

<div style="margin: 0 36px; margin-top: 14px; display: flex; align-items: center; gap: 14px; background: #1d2b86; color: #ffffff; border-radius: 12px; padding: 10px 16px; font-size: 14px">
<span style="font-weight: 600">3 selected</span>
<span style="color: #c3cdfb">Total value ₹42.3L</span>
<span style="margin-left: auto; display: flex; gap: 8px">
<span style="height: 34px; padding: 0 14px; border-radius: 8px; background: #2b3a9c; border: 1px solid #4455b8; display: flex; align-items: center; font-weight: 600">Reject</span>
<span style="height: 34px; padding: 0 14px; border-radius: 8px; background: #3b7ef8; display: flex; align-items: center; font-weight: 600">Approve selected</span>
</span>
</div>

<div style="margin: 14px 36px 0; border: 1px solid #dde2f3; border-radius: 14px; overflow: hidden; flex-grow: 1; display: flex; flex-direction: column">
<div style="display: grid; grid-template-columns: 36px 1.1fr 0.7fr 2fr 1.1fr 1.4fr 1.1fr 0.9fr 0.8fr 1.1fr 100px; gap: 12px; padding: 12px 18px; background: #f8f9fe; font-size: 12px; font-weight: 600; color: #5b6180; border-bottom: 1px solid #dde2f3; align-items: center">
<span><span style="display: block; width: 16px; height: 16px; border: 1.5px solid #9aa1bd; border-radius: 4px"></span></span>
<span>ID</span><span>Type</span><span>Customer</span><span>Reference</span><span>Raised by</span><span style="text-align: right">Amount</span><span style="text-align: right">Margin</span><span style="text-align: right">Waiting</span><span>Status</span><span style="text-align: right">Actions</span>
</div>
<sc-for list="{{rows}}" as="r" hint-placeholder-count="10">
<div style="{{r.rowStyle}}">
<span><span style="{{r.checkStyle}}">{{r.check}}</span></span>
<span style="font-weight: 600; color: #2f4de0">{{r.id}}</span>
<span><span style="{{r.tagStyle}}">{{r.type}}</span></span>
<span style="font-weight: 600; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{r.cust}}</span>
<span style="color: #5b6180">{{r.ref}}</span>
<span style="display: flex; align-items: center; gap: 8px"><span style="{{r.avStyle}}">{{r.ini}}</span>{{r.by}}</span>
<span style="text-align: right; font-weight: 700; color: #1d2b86">{{r.amt}}</span>
<span style="{{r.marginStyle}}">{{r.margin}}</span>
<span style="text-align: right"><span style="{{r.ageStyle}}">{{r.age}}</span></span>
<span><span style="background: #fff1d6; color: #92400e; border-radius: 6px; padding: 2px 8px; font-size: 12px; font-weight: 600">Pending</span></span>
<span style="display: flex; justify-content: flex-end; gap: 6px">
<span style="width: 30px; height: 30px; border-radius: 8px; border: 1px solid #fecdd3; background: #fff1f2; display: flex; align-items: center; justify-content: center"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#be123c" stroke-width="2.4" stroke-linecap="round"><path d="M18 6l-12 12"></path><path d="M6 6l12 12"></path></svg></span>
<span style="width: 30px; height: 30px; border-radius: 8px; background: #2f4de0; display: flex; align-items: center; justify-content: center"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"><path d="M5 12l5 5l10 -10"></path></svg></span>
</span>
</div>
</sc-for>
<div style="margin-top: auto; display: flex; justify-content: space-between; align-items: center; padding: 12px 18px; border-top: 1px solid #dde2f3; font-size: 13px; color: #5b6180">
<span>1 to 10 of 15</span>
<span style="display: flex; gap: 6px">
<span style="padding: 6px 12px; border: 1px solid #dde2f3; border-radius: 8px">Previous</span>
<span style="padding: 6px 12px; border-radius: 8px; background: #eef2ff; color: #1d2b86; font-weight: 600">1</span>
<span style="padding: 6px 12px; border: 1px solid #dde2f3; border-radius: 8px">2</span>
<span style="padding: 6px 12px; border: 1px solid #dde2f3; border-radius: 8px">Next</span>
</span>
</div>
</div>
<div style="height: 24px"></div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":1000}}'>
class Component extends DCLogic {
  renderVals() {
    const tc = { PT: ['#e8edff', '#2f4de0', 'Payment terms'], ORC: ['#e6f6f4', '#0f766e', 'ORC'], COF: ['#fff0e2', '#c2410c', 'COF'] };
    const tabs = [['All', '#1d2b86', 15, true], ['Payment terms', '#2f4de0', 6], ['ORC', '#0d9488', 4], ['COF', '#ea7a1a', 5]].map((t) => ({
      label: t[0], count: t[2],
      style: 'display: flex; align-items: center; gap: 8px; padding: 16px 14px 13px; font-size: 14px; border-bottom: 3px solid ' + (t[3] ? t[1] : 'transparent') + '; color: ' + (t[3] ? t[1] : '#5b6180') + '; font-weight: ' + (t[3] ? 600 : 500),
      dot: 'width: 9px; height: 9px; border-radius: 50%; background: ' + t[1],
      countStyle: 'border-radius: 999px; padding: 1px 8px; font-size: 12px; ' + (t[3] ? 'background: ' + t[1] + '; color: #ffffff' : 'background: #eef1fb; color: #5b6180')
    }));
    const pc = { 'Ravi Kumar': ['#e8edff', '#2f4de0'], 'Sneha Reddy': ['#fce7f3', '#be185d'], 'Arjun Mehta': ['#e6f6f4', '#0f766e'], 'Kiran Rao': ['#fff0e2', '#c2410c'] };
    const data = [
      ['COF-00021', 'COF', 'Cyient Ltd', 'QTN-00038', 'Arjun Mehta', '₹18,24,000', 8.4, '3d', true, true],
      ['APR-00012', 'PT', 'Tata Projects', 'QTN-00045', 'Ravi Kumar', '₹8,40,000', null, '2d', true, true],
      ['COF-00044', 'COF', 'Greenpark Hotels and Resorts', 'QTN-00083', 'Sneha Reddy', '₹15,66,000', 21.6, '2d', true, true],
      ['ORC-00031', 'ORC', 'Infosys BPM', 'Artha Data', 'Ravi Kumar', '₹42,750', null, '9h', false, false],
      ['APR-00011', 'PT', "Dr. Reddy's Labs", 'QTN-00036', 'Sneha Reddy', '₹5,60,000', null, '5h', false, false],
      ['COF-00042', 'COF', 'Hetero Drugs', 'QTN-00079', 'Kiran Rao', '₹9,12,500', 3.1, '4h', false, false],
      ['ORC-00030', 'ORC', 'Aurobindo Pharma', 'NetSecure LLP', 'Arjun Mehta', '₹61,200', null, '3h', false, false],
      ['APR-00010', 'PT', 'Cyient Ltd', 'QTN-00038', 'Arjun Mehta', '₹12,90,000', null, '2h', false, false],
      ['COF-00041', 'COF', 'Infosys BPM', 'QTN-00041', 'Ravi Kumar', '₹4,08,000', 14.2, '1h', false, false],
      ['ORC-00029', 'ORC', 'Tata Projects', 'Artha Data', 'Kiran Rao', '₹28,400', null, '40m', false, false]
    ];
    const rows = data.map((d, i) => {
      const sel = d[9];
      const t = tc[d[1]];
      const m = d[6];
      return {
        id: d[0], type: d[1], cust: d[2], ref: d[3], by: d[4], amt: d[5], age: d[7],
        ini: d[4].split(' ').map((w) => w[0]).join(''),
        margin: m === null ? '—' : m.toFixed(1) + '%',
        check: sel ? '✓' : '',
        rowStyle: 'display: grid; grid-template-columns: 36px 1.1fr 0.7fr 2fr 1.1fr 1.4fr 1.1fr 0.9fr 0.8fr 1.1fr 100px; gap: 12px; padding: 12px 18px; font-size: 14px; align-items: center; border-bottom: 1px solid #f3f5fc; background: ' + (sel ? '#f5f7ff' : (i % 2 ? '#fcfcff' : '#ffffff')),
        checkStyle: 'display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 4px; font-size: 11px; color: #ffffff; font-weight: 700; ' + (sel ? 'background: #2f4de0; border: 1.5px solid #2f4de0' : 'border: 1.5px solid #9aa1bd'),
        tagStyle: 'background: ' + t[0] + '; color: ' + t[1] + '; border-radius: 6px; padding: 2px 8px; font-size: 11px; font-weight: 700',
        avStyle: 'width: 26px; height: 26px; border-radius: 8px; background: ' + pc[d[4]][0] + '; color: ' + pc[d[4]][1] + '; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700',
        marginStyle: 'text-align: right; font-weight: 600; color: ' + (m === null ? '#9aa1bd' : m >= 20 ? '#047857' : m >= 5 ? '#b45309' : '#be123c'),
        ageStyle: d[8] ? 'font-size: 12px; font-weight: 700; color: #be123c; background: #ffe0e3; border-radius: 6px; padding: 2px 8px' : 'font-size: 13px; color: #5b6180'
      };
    });
    return { tabs, rows, filters: ['Raised by: Anyone', 'Customer: All', 'Date: This month', 'Amount: Any'] };
  }
}
</script>
</body>
</html>
