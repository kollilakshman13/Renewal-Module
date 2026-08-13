frappe.ui.form.on('Issue', {
	refresh: function(frm) {
		if (frm.fields_dict.custom_checklist_state) {
			let raw_field = frm.fields_dict.custom_checklist_state;
			let wrapper = raw_field.$wrapper;
			
			// Hide the raw input / read-only display
			wrapper.find('textarea, .control-value').hide();
			
			// Remove any previous custom rendering
			wrapper.find('.custom-checklist-view').remove();
			
			let val = frm.doc.custom_checklist_state;
			let checkedStates = {};
			if (val) {
				try {
					checkedStates = JSON.parse(val);
				} catch(e) {
					checkedStates = {};
				}
			}
			
			// Build custom formatted checklist block
			let $view = $('<div class="custom-checklist-view"></div>').css({
				'border': '1px solid var(--border-color, #d1d8e0)',
				'border-radius': '8px',
				'padding': '12px 16px',
				'background-color': 'var(--background-color, #f8f9fa)',
				'margin-top': '4px'
			});
			
			$view.append($('<h5 style="margin-top: 0; margin-bottom: 12px; font-weight: 600; color: var(--text-color, #1f2937);">Resolution Checklist Progress</h5>'));
			
			let hasItems = false;
			if (checkedStates && typeof checkedStates === 'object') {
				// Collect valid item keys from _selected_items array and top-level object keys,
				// excluding internal metadata keys starting with '_' (e.g. _selected_items, _unlocked).
				let itemKeysSet = new Set();

				if (Array.isArray(checkedStates._selected_items)) {
					checkedStates._selected_items.forEach(k => {
						if (k && typeof k === 'string' && !k.startsWith('_')) {
							itemKeysSet.add(k);
						}
					});
				}

				Object.keys(checkedStates).forEach(k => {
					if (!k.startsWith('_')) {
						itemKeysSet.add(k);
					}
				});

				let keys = Array.from(itemKeysSet);
				if (keys.length > 0) {
					hasItems = true;
					keys.forEach(key => {
						let info = checkedStates[key];
						let status = "";
						let user_meta = "";
						let activity = key;
						let level = "";
						
						if (key.indexOf('::') !== -1) {
							let parts = key.split('::');
							level = parts[0];
							activity = parts[1];
						}
						
						if (typeof info === 'string') {
							status = info;
						} else if (info && typeof info === 'object') {
							status = info.status;
							if (info.username || info.user) {
								let actionWord = status === 'completed' ? 'Completed' : status === 'not_required' ? 'Marked N/A' : `Transferred to ${info.transferred_to || 'higher level'}`;
								let timeStr = info.timestamp ? info.timestamp.substring(0, 16) : '';
								user_meta = `${actionWord} by ${info.username || info.user} ${timeStr}`;
							}
						}
						
						let icon = '○';
						let iconColor = '#ccc';
						let textColor = 'var(--text-color, #1f2937)';
						let textDecoration = 'none';
						
						if (status === 'completed') {
							icon = '✓';
							iconColor = '#28a745';
							textColor = 'var(--text-muted, #6c757d)';
							textDecoration = 'line-through';
						} else if (status === 'not_required') {
							icon = '—';
							iconColor = '#6c757d';
							textColor = 'var(--text-muted, #6c757d)';
						} else if (status === 'transferred') {
							icon = '➔';
							iconColor = 'var(--blue, #1a73e8)';
							textColor = 'var(--text-muted, #6c757d)';
						}
						
						let $itemDiv = $('<div style="display: flex; align-items: flex-start; margin-bottom: 10px; gap: 8px; line-height: 1.4;"></div>');
						
						let $iconSpan = $('<span style="font-size: 14px; font-weight: bold; width: 20px; display: inline-block; text-align: center;"></span>')
							.text(icon)
							.css('color', iconColor);
							
						let $contentDiv = $('<div style="flex: 1;"></div>');
						
						let $textSpan = $('<span style="font-size: 13px;"></span>')
							.text(activity)
							.css({
								'color': textColor,
								'text-decoration': textDecoration
							});
							
						if (level) {
							let $badge = $('<span class="badge" style="font-size: 10px; background-color: var(--fg-color, #eaedf1); color: var(--text-muted, #6c757d); border: 1px solid var(--border-color, #d1d8e0); margin-right: 8px; padding: 2px 5px; border-radius: 4px;"></span>')
								.text(level);
							$textSpan.prepend($badge);
						}
						
						$contentDiv.append($textSpan);
						
						if (user_meta) {
							let $metaDiv = $('<span style="font-size: 11px; color: var(--text-muted, #6c757d); display: block; margin-top: 2px;"></span>')
								.text(user_meta);
							$contentDiv.append($metaDiv);
						}
						
						$itemDiv.append($iconSpan).append($contentDiv);
						$view.append($itemDiv);
					});
				}
			}
			
			if (!hasItems) {
				$view.append($('<div style="font-size: 12px; color: var(--text-muted, #6c757d); font-style: italic;">No checklist actions recorded yet.</div>'));
			}
			
			wrapper.append($view);
		}
	}
});
