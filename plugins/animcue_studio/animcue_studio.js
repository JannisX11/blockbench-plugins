/* SPDX-License-Identifier: LGPL-3.0-or-later */
(() => {
"use strict";
const Locale = (() => {
    const PREFIX = 'animcue_studio';

    const DICT = {
        en: {
            plugin_title: 'AnimCue Studio',
            plugin_description: 'Animate multiple models and a scene camera on one Blockbench timeline, with PAL / MoreRotation bend support.',
            format_name: 'AnimCue Scene',
            format_description: 'Multi-texture scene format for AnimCue interactive animations.',
            panel_title: 'AnimCue',
            menu_root: 'AnimCue',
            menu_add_participant: 'Add Actor',
            menu_import_bbmodel: 'Model File (.bbmodel / .geo.json)...',
            menu_import_pal_player: 'PAL Bend Player',
            menu_import_pal_dragoncore: 'PAL DragonCore Player',
            menu_import_vanilla: 'Vanilla Entity...',
            menu_add_camera: 'Add Camera',
            menu_edit_participant: 'Edit Actor...',
            menu_place_viewport: 'Place at Frame 0',
            menu_set_start_pos: 'Start Position (Frame 0)...',
            menu_import_actor_anim: 'Import Animation onto Actor...',
            menu_add_event: 'Add Event Marker...',
            menu_show_tracks: 'Show Active Tracks',
            menu_import_scene: 'AnimCue Animation...',
            menu_export_scene: 'AnimCue Animation...',
            menu_export_selected: 'Export Selected Animation...',
            menu_export_all: 'Export All Animations...',
            menu_new_scene: 'AnimCue Scene',
            menu_select_root: 'Select Root',
            menu_duplicate_participant: 'Duplicate',
            menu_remove_participant: 'Remove',
            menu_look_camera: 'Look Through Camera',
            toolbar_import: 'Import AnimCue Animation',
            toolbar_export: 'Export AnimCue Animation',
            kind_model: 'Model',
            kind_entity: 'Entity',
            kind_block: 'Block',
            kind_item: 'Item',
            rig_auto: 'Auto',
            rig_generic: 'Bedrock',
            rig_pal_player: 'PAL Bend',
            rig_pal_dragoncore: 'DragonCore',
            badge_pal_linked: 'PAL {version}',
            badge_pal_standalone: 'Built-in Bend',
            badge_subject: 'Subject',
            badge_pal: 'PAL',
            badge_dragoncore: 'DragonCore',
            badge_camera: 'Camera',
            panel_no_project: 'Open a rigged model, or create a new AnimCue Scene.',
            panel_create_scene: 'New Scene',
            panel_subject_label: 'Subject',
            panel_subject_unnamed: 'Untitled',
            panel_participants_heading: 'Actors',
            panel_footer_actor_one: '1 actor',
            panel_footer_actor_many: '{count} actors',
            panel_empty_participants: 'No actors yet. Click + above to add a model or player.',
            panel_camera_heading: 'Camera',
            panel_camera_none: 'No camera',
            panel_camera_ready: 'Camera track',
            panel_btn_add: 'Add Actor',
            panel_btn_add_file: 'Model File',
            panel_btn_add_pal: 'PAL Player',
            panel_btn_add_dc: 'DragonCore',
            panel_btn_add_vanilla: 'Vanilla',
            panel_btn_add_camera: 'Add Camera',
            panel_btn_event: 'Add Event',
            panel_btn_tracks: 'Show Active Tracks',
            panel_btn_import: 'Import',
            panel_btn_export: 'Export',
            tip_toggle_vis: 'Toggle visibility',
            tip_select_root: 'Select root',
            tip_place_zero: 'Move at Frame 0',
            tip_start_pos: 'Exact Frame 0 position',
            tip_import_anim: 'Import animation onto actor',
            tip_edit: 'Edit actor',
            tip_move_up: 'Move up',
            tip_move_down: 'Move down',
            tip_duplicate: 'Duplicate',
            tip_remove: 'Remove',
            tip_more: 'More actions',
            tip_look_camera: 'Look through camera',
            tip_place_camera: 'Move camera',
            tip_pal_linked: 'Linked with PAL Bend Player Tools (PAL, MoreRotation, DragonCore & Emote).',
            tip_pal_standalone: 'PAL Bend Player Tools not installed. Basic *_bend export still works.',
            dialog_participant_add_file: 'Add Actor',
            dialog_participant_add_pal: 'Add PAL Player',
            dialog_participant_add_dc: 'Add DragonCore Player',
            dialog_participant_add_vanilla: 'Add Vanilla Entity',
            dialog_participant_edit: 'Edit Actor',
            field_role: 'Role',
            field_role_desc: 'Used to bind this actor in code (cannot be "primary").',
            field_type: 'Asset Type',
            field_id: 'Asset ID',
            field_id_desc: 'Resource ID in namespace:path format.',
            field_rig_mode: 'Rig Mode',
            field_initial_offset: 'Frame 0 Offset',
            field_initial_offset_desc: 'Optional starting offset in model units (16 = 1 block).',
            field_texture_optional: 'Texture (.png)',
            dialog_geo_texture_title: 'Select Texture',
            dialog_geo_texture_msg: 'Load a .png texture for this geometry now, or skip.',
            btn_choose_texture: 'Load Texture...',
            btn_skip_texture: 'Skip',
            dialog_vanilla_title: 'Vanilla Entity Template',
            field_vanilla_search: 'Search...',
            field_vanilla_entry: 'Entity',
            dialog_start_pos_title: 'Start Position (Frame 0)',
            dialog_event_title: 'Add Event Marker',
            field_event_name: 'Event',
            field_event_time: 'Time (s)',
            field_event_desc: 'Written to the primary animation timeline.',
            dialog_export_title: 'Export AnimCue Animation',
            field_export_scope: 'Scope',
            scope_selected: 'Selected ({name})',
            scope_all: 'All ({count})',
            field_export_static: 'Include unkeyed visible actors at Frame 0',
            field_export_camera: 'Include camera track',
            field_export_primary_pal: 'Convert subject with PAL / MoreRotation',
            field_export_summary: 'Summary',
            export_summary_text: '{clips} clip(s), {participants} actor(s), Camera: {camera}, PAL: {pal}',
            export_yes: 'Yes',
            export_no: 'No',
            export_file_type: 'AnimCue Animation',
            dialog_import_scene_title: 'Import AnimCue Animation',
            dialog_import_missing_title: 'Missing Roles',
            dialog_import_missing_msg: 'Imported {clips} clip(s). Roles not in this scene: {roles}.',
            dialog_confirm_remove_title: 'Remove Actor',
            dialog_confirm_remove_msg: 'Remove "{role}" from this scene?',
            dialog_confirm_remove_camera: 'Remove the scene camera?',
            msg_scene_copied: 'Opened multi-texture copy "{name}".',
            msg_scene_created: 'Created new AnimCue scene.',
            msg_participant_added: 'Added "{role}".',
            msg_participant_removed: 'Removed "{role}".',
            msg_camera_added: 'Added scene camera.',
            msg_camera_aligned: 'Aligned to camera ({time}s).',
            msg_event_inserted: 'Added event "{name}" at {time}s.',
            msg_exported: 'Exported {name}.',
            msg_imported_scene: 'Imported {clips} clip(s), {matched} actor track(s){extra}.',
            msg_imported_actor: 'Imported {clips} clip(s) onto "{role}" ({profile}).',
            msg_pal_plugin_required: 'Install "PAL Bend Player Tools" to add built-in PAL / DragonCore players or import .emote files.',
            err_switch_back_project: 'Switch back to the AnimCue project first.',
            err_switch_back_anim: 'Switch back to the original animation first.',
            err_no_project: 'Open or create a rigged model project first.',
            err_select_participant: 'Select an actor in the AnimCue panel or Outliner.',
            err_role_invalid: 'Enter a role name other than "primary".',
            err_type_invalid: 'Select a valid asset type.',
            err_id_invalid: 'Asset ID must use namespace:path format.',
            err_role_duplicate: 'Role "{role}" already exists.',
            err_max_participants: 'At most 64 actors are supported per animation.',
            err_invalid_bbmodel: 'Select a valid .bbmodel or Bedrock .geo.json file.',
            err_empty_model: 'The selected model has no bones or elements.',
            err_duplicate_bone: 'Duplicate or reserved bone name "{name}".',
            err_nested_scene: 'Select a single model, not another AnimCue scene.',
            err_unsupported_element: 'Unsupported element type "{type}".',
            err_create_participant_failed: 'Failed to add actor "{role}".',
            err_scene_copy_failed: 'Could not create multi-texture scene copy.',
            err_root_not_top_level: 'Move actor root groups back to the top level of the Outliner.',
            err_no_animation: 'Create or select an animation first.',
            err_duplicate_anim_name: 'Duplicate animation name "{name}".',
            err_duplicate_display_bone: 'Duplicate bone name in Outliner: "{name}".',
            err_nested_participant_root: 'Actor root groups must stay at the top level.',
            err_global_rotation: '{role} / {bone} uses global rotation (relative_to). Use local rotation or the actor root.',
            err_invalid_time: 'Invalid keyframe time "{time}".',
            err_empty_keyframe: 'Keyframe has no value.',
            err_unsupported_lerp: 'Unsupported interpolation "{mode}".',
            err_vector_length: 'Vector must have 3 numbers [X, Y, Z].',
            err_numeric_required: 'Actor tracks only support numeric keyframes.',
            err_invalid_coords: 'Enter valid numbers for X, Y, and Z.',
            err_event_empty: 'Enter an event name.',
            err_invalid_json: 'Invalid JSON: {message}',
            err_not_animcue_file: 'File has no "animations" field.',
            err_vanilla_offline: 'Could not load CEM templates. Import a local .bbmodel or .geo.json instead.',
            err_vanilla_missing: 'Template "{id}" not found.',
            err_vanilla_no_format: 'OptiFine entity format is unavailable in this Blockbench build.',
            err_vanilla_select: 'Select a template.',
            err_no_camera: 'Add a camera first.',
            err_camera_invalid_channel: 'Camera / {channel}: {message}',
            err_emote_needs_pal: 'Importing .emote files requires "PAL Bend Player Tools".',
            panel_adaptive_heading: 'Adaptive & Flow',
            panel_adaptive_no_clip: 'Select or create an animation clip to configure Blend, Anchors, Warp, IK & Branches.',
            adaptive_blend: 'Scene Blend',
            adaptive_blend_off: 'Off (instant cut)',
            adaptive_blend_summary: 'In {in}s · Out {out}s ({mode})',
            adaptive_anchors: 'Target Anchors',
            adaptive_anchors_empty: 'No dynamic anchors',
            adaptive_warp: 'Motion Warping',
            adaptive_warp_empty: 'No warp windows',
            adaptive_ik: 'IK Constraints',
            adaptive_ik_empty: 'No IK constraints',
            adaptive_branches: 'Scene Branches',
            adaptive_branches_empty: 'No branch rules',
            adaptive_preset_grab: 'Universal Grab Preset',
            adaptive_preset_grab_tip: 'Auto-generate Anchors + Motion Warping + Dual-Hand & Aim IK + Blend between two actors.',
            menu_adaptive_root: 'Adaptive (Warp / IK / Anchors)',
            menu_edit_blend: 'Scene Blend...',
            menu_manage_anchors: 'Target Anchors...',
            menu_manage_warp: 'Motion Warping...',
            menu_manage_ik: 'IK Constraints...',
            menu_manage_branches: 'Scene Branches...',
            menu_preset_grab: 'Universal Grab Preset...',
            dialog_blend_title: 'Scene Blend (Enter / Exit)',
            field_blend_in: 'Blend-In (s)',
            field_blend_in_curve: 'Blend-In Curve',
            field_blend_out: 'Blend-Out (s)',
            field_blend_out_curve: 'Blend-Out Curve',
            field_blend_out_mode: 'Blend-Out Mode',
            field_blend_root: 'Blend Root',
            field_blend_bones: 'Blend Bones',
            field_blend_camera: 'Blend Camera',
            dialog_anchors_title: 'Dynamic Target Anchors ({clip})',
            dialog_anchor_edit: 'Target Anchor',
            field_anchor_id: 'Anchor ID',
            field_anchor_role: 'Target Role',
            field_anchor_bone: 'Target Bone (optional)',
            field_anchor_offset: 'Bone Offset (px)',
            field_anchor_semantic: 'Semantic Point',
            field_anchor_fallback: 'Fallback Point',
            field_anchor_clearance: 'Auto Clearance Stand Distance',
            field_anchor_margin: 'Clearance Margin (blocks)',
            field_anchor_ground_snap: 'Snap Y to Target Ground',
            dialog_warp_title: 'Motion Warping — {role}',
            dialog_warp_edit: 'Motion Warp Window',
            field_warp_id: 'Window ID',
            field_warp_start: 'Start (s)',
            field_warp_end: 'End (s)',
            field_warp_target: 'Target Anchor ID',
            field_warp_mode: 'Warp Mode',
            field_warp_axes: 'Axes',
            field_warp_yaw: 'Warp Yaw',
            field_warp_arc: 'Arc-Length Weighted (no foot-slide)',
            field_warp_max_dist: 'Max Distance (blocks)',
            field_warp_collision: 'Collision Policy',
            dialog_ik_title: 'IK Constraints — {role}',
            dialog_ik_edit: 'IK Constraint',
            field_ik_id: 'Constraint ID',
            field_ik_type: 'Solver Type',
            field_ik_chain: 'Bone Chain (comma-separated)',
            field_ik_weights: 'Chain Weights (optional, Aim)',
            field_ik_target: 'Target Anchor ID',
            field_ik_pole: 'Pole Hint [X, Y, Z]',
            field_ik_weight: 'Weight Curve (e.g. 0.15:0, 0.35:1, 0.9:1, 1.1:0)',
            field_ik_max_yaw: 'Max Yaw (deg, Aim)',
            field_ik_max_pitch: 'Max Pitch (deg, Aim)',
            field_ik_iterations: 'Max Iterations (FABRIK)',
            dialog_branches_title: 'Scene Branches ({clip})',
            dialog_branch_edit: 'Branch Rule',
            field_branch_id: 'Branch ID',
            field_branch_trigger: 'Trigger',
            field_branch_marker: 'Marker Name (marker trigger)',
            field_branch_start: 'Window Start (s)',
            field_branch_end: 'Window End (s)',
            field_branch_condition: 'Condition Key',
            field_branch_target: 'Target Animation (name or file#anim)',
            field_branch_blend: 'Crossfade (s)',
            field_branch_priority: 'Priority',
            dialog_preset_grab_title: 'Universal Grab Preset (Warp + Anchors + IK)',
            field_preset_attacker: 'Attacker Role',
            field_preset_victim: 'Victim Role',
            field_preset_contact: 'Grab Contact Time (s)',
            field_preset_release: 'Release Time (s)',
            btn_add_item: 'Add',
            btn_edit_item: 'Edit',
            btn_delete_item: 'Delete',
            btn_close: 'Done',
            msg_saved_adaptive: 'Saved adaptive settings.',
            msg_preset_grab_applied: 'Generated Universal Grab setup ({attacker} -> {victim}).',
            err_duplicate_anchor: 'Duplicate anchor ID "{id}".',
            err_anchor_needs_role_or_pos: 'Anchor "{id}" requires a target role or explicit position.',
            err_duplicate_warp: 'Duplicate motion_warping ID "{id}" on role "{role}".',
            err_duplicate_ik: 'Duplicate IK ID "{id}" on role "{role}".',
            err_duplicate_branch: 'Duplicate branch ID "{id}".',
            err_branch_needs_marker: 'Marker branch "{id}" requires a marker name.',
            err_invalid_window: 'Invalid time window in "{id}".',
            err_weight_curve_format: 'Weight curve must be a number or "time:value, ..." pairs.',
            err_preset_distinct_roles: 'Select two different actor roles.',
            adaptive_fsm: 'State Machine & QTE',
            adaptive_fsm_summary: '{count} states configured',
            adaptive_fsm_empty: 'No state machine (single clip)',
            adaptive_matcher: 'Dynamic Scene Matcher',
            adaptive_matcher_on: 'Match rules active',
            adaptive_matcher_off: 'Manual SceneId trigger',
            adaptive_sockets: '6DoF Sockets',
            adaptive_sockets_empty: 'No custom sockets',
            btn_toggle_gizmos: 'Gizmos',
            btn_live_ik: 'Live IK',
            btn_dummy_scale: 'Dummy Size',
            btn_quick_sync: 'Quick Sync',
            dialog_fsm_title: 'Scene State Machine Graph & QTE Editor',
            btn_fsm_qte_template: 'Insert Grab + Struggle QTE Template',
            dialog_matcher_title: 'Dynamic Scene Matching Rules',
            field_match_enabled: 'Enable Dynamic Matching Metadata',
            field_match_sector: 'Relative Sector',
            field_match_min_dist: 'Min Distance (blocks)',
            field_match_max_dist: 'Max Distance (blocks)',
            field_match_min_height: 'Min Target Height',
            field_match_max_height: 'Max Target Height',
            field_match_req_env: 'Required Environment Tags (comma-separated)',
            dialog_sockets_title: '6DoF Named Sockets',
            field_sockets_json: 'Sockets JSON Array',
            dialog_quick_sync_title: 'Quick Sync Export to Game Assets',
            field_quick_sync_path: 'Target .animation.json Path',
            msg_quick_synced: 'Synced animation JSON to {path}.'
        },
        zh: {
            plugin_title: 'AnimCue 合拍',
            plugin_description: '在同一时间轴制作多角色互动动画与镜头轨道，支持 PAL / MoreRotation 弯曲骨骼。',
            format_name: '合拍场景 (AnimCue)',
            format_description: '支持多贴图与多角色同轴编辑的合拍动画场景。',
            panel_title: '合拍场景',
            menu_root: '合拍 (AnimCue)',
            menu_add_participant: '添加角色',
            menu_import_bbmodel: '模型文件 (.bbmodel / .geo.json)...',
            menu_import_pal_player: 'PAL 弯曲玩家',
            menu_import_pal_dragoncore: 'PAL 龙核玩家',
            menu_import_vanilla: '原版实体模板...',
            menu_add_camera: '添加镜头',
            menu_edit_participant: '编辑角色...',
            menu_place_viewport: '第 0 帧摆位',
            menu_set_start_pos: '设置起始坐标 (0s)...',
            menu_import_actor_anim: '导入动画到该角色...',
            menu_add_event: '插入事件标记...',
            menu_show_tracks: '展开当前轨道',
            menu_import_scene: '合拍动画 (.animation.json)...',
            menu_export_scene: '合拍动画 (.animation.json)...',
            menu_export_selected: '导出当前动画...',
            menu_export_all: '导出全部动画...',
            menu_new_scene: '合拍场景 (AnimCue)',
            menu_select_root: '选中根组',
            menu_duplicate_participant: '复制角色',
            menu_remove_participant: '移除角色',
            menu_look_camera: '预览镜头视角',
            toolbar_import: '导入合拍动画',
            toolbar_export: '导出合拍动画',
            kind_model: '模型',
            kind_entity: '实体',
            kind_block: '方块',
            kind_item: '物品',
            rig_auto: '自动',
            rig_generic: '基岩骨骼',
            rig_pal_player: 'PAL 弯曲',
            rig_pal_dragoncore: '龙核玩家',
            badge_pal_linked: 'PAL {version}',
            badge_pal_standalone: '基础弯曲',
            badge_subject: '主体',
            badge_pal: 'PAL',
            badge_dragoncore: '龙核',
            badge_camera: '镜头',
            panel_no_project: '先打开带骨骼的模型，或新建一个合拍场景。',
            panel_create_scene: '新建场景',
            panel_subject_label: '主体',
            panel_subject_unnamed: '未命名',
            panel_participants_heading: '角色列表',
            panel_footer_actor_one: '1 个角色',
            panel_footer_actor_many: '{count} 个角色',
            panel_empty_participants: '还没有参与者，点上方 + 号添加模型或玩家。',
            panel_camera_heading: '镜头',
            panel_camera_none: '未添加镜头',
            panel_camera_ready: '镜头轨道',
            panel_btn_add: '添加角色',
            panel_btn_add_file: '模型文件',
            panel_btn_add_pal: 'PAL 玩家',
            panel_btn_add_dc: '龙核玩家',
            panel_btn_add_vanilla: '原版实体',
            panel_btn_add_camera: '添加镜头',
            panel_btn_event: '插事件',
            panel_btn_tracks: '展开轨道',
            panel_btn_import: '导入',
            panel_btn_export: '导出',
            tip_toggle_vis: '显示 / 隐藏',
            tip_select_root: '选中根组',
            tip_place_zero: '第 0 帧摆位',
            tip_start_pos: '输入第 0 帧坐标',
            tip_import_anim: '导入动画到该角色（PAL / Emote / 龙核 / 基岩）',
            tip_edit: '编辑角色',
            tip_move_up: '上移顺序',
            tip_move_down: '下移顺序',
            tip_duplicate: '复制一份',
            tip_remove: '移除',
            tip_more: '更多操作',
            tip_look_camera: '按当前帧预览镜头视角',
            tip_place_camera: '移动镜头',
            tip_pal_linked: '已连接 PAL Bend Player Tools（支持 PAL、MoreRotation、龙核与 Emote）。',
            tip_pal_standalone: '未安装 PAL Bend Player Tools，仍可使用基础 *_bend 导出。',
            dialog_participant_add_file: '添加角色',
            dialog_participant_add_pal: '添加 PAL 弯曲玩家',
            dialog_participant_add_dc: '添加龙核玩家',
            dialog_participant_add_vanilla: '添加原版实体',
            dialog_participant_edit: '编辑角色',
            field_role: '角色名',
            field_role_desc: '代码绑定用的名称（不能填 primary）。',
            field_type: '素材类型',
            field_id: '资源 ID',
            field_id_desc: '格式：namespace:path。',
            field_rig_mode: '骨骼模式',
            field_initial_offset: '第 0 帧偏移',
            field_initial_offset_desc: '可选起始位移（模型单位，16 = 1 格）。',
            field_texture_optional: '贴图 (.png)',
            dialog_geo_texture_title: '选择贴图',
            dialog_geo_texture_msg: '现在为这个模型指定一张 .png 贴图，或者先跳过。',
            btn_choose_texture: '选择贴图...',
            btn_skip_texture: '跳过',
            dialog_vanilla_title: '原版实体模板',
            field_vanilla_search: '搜索实体...',
            field_vanilla_entry: '实体',
            dialog_start_pos_title: '起始坐标 (0s)',
            dialog_event_title: '插入事件标记',
            field_event_name: '事件名',
            field_event_time: '时间 (秒)',
            field_event_desc: '写入主动画 timeline 轨道。',
            dialog_export_title: '导出合拍动画',
            field_export_scope: '范围',
            scope_selected: '当前动画（{name}）',
            scope_all: '全部动画（{count} 个）',
            field_export_static: '包含无关键帧的可见角色（写入第 0 帧静止位）',
            field_export_camera: '导出镜头轨道',
            field_export_primary_pal: '主体按 PAL / MoreRotation 转换',
            field_export_summary: '摘要',
            export_summary_text: '{clips} 个动画，{participants} 个角色，镜头：{camera}，PAL：{pal}',
            export_yes: '是',
            export_no: '否',
            export_file_type: '合拍动画',
            dialog_import_scene_title: '导入合拍动画',
            dialog_import_missing_title: '部分角色未匹配',
            dialog_import_missing_msg: '已导入 {clips} 个动画，场景中缺少这些角色：{roles}。',
            dialog_confirm_remove_title: '移除角色',
            dialog_confirm_remove_msg: '确定移除角色「{role}」？',
            dialog_confirm_remove_camera: '确定移除场景镜头？',
            msg_scene_copied: '已新建多贴图副本「{name}」。',
            msg_scene_created: '已新建合拍场景。',
            msg_participant_added: '已添加「{role}」。',
            msg_participant_removed: '已移除「{role}」。',
            msg_camera_added: '已添加镜头。',
            msg_camera_aligned: '已对齐到 {time}s 镜头视角。',
            msg_event_inserted: '已在 {time}s 插入事件「{name}」。',
            msg_exported: '已导出 {name}。',
            msg_imported_scene: '已导入 {clips} 个动画，匹配 {matched} 组角色轨道{extra}。',
            msg_imported_actor: '已向「{role}」导入 {clips} 个动画（{profile}）。',
            msg_pal_plugin_required: '请先安装并启用「PAL Bend Player Tools」插件以使用内置 PAL / 龙核玩家或导入 .emote。',
            err_switch_back_project: '请先切回刚才的合拍工程。',
            err_switch_back_anim: '请先切回刚才的动画。',
            err_no_project: '请先打开或新建带骨骼的模型工程。',
            err_select_participant: '请先在合拍面板或大纲中选中一个角色。',
            err_role_invalid: '请填写角色名（不能用 primary）。',
            err_type_invalid: '请选择有效的素材类型。',
            err_id_invalid: '资源 ID 必须是 namespace:path 格式。',
            err_role_duplicate: '角色「{role}」已存在。',
            err_max_participants: '单个动画最多支持 64 个角色。',
            err_invalid_bbmodel: '请选择有效的 .bbmodel 或 Bedrock .geo.json 文件。',
            err_empty_model: '模型里没有骨骼或方块。',
            err_duplicate_bone: '骨骼名重复或受保留：「{name}」。',
            err_nested_scene: '请导入单个模型，不要嵌套导入合拍场景。',
            err_unsupported_element: '当前场景不支持部件类型「{type}」。',
            err_create_participant_failed: '无法添加角色「{role}」。',
            err_scene_copy_failed: '无法创建多贴图场景副本。',
            err_root_not_top_level: '请把角色根组移回大纲顶层。',
            err_no_animation: '请先新建或选中一个动画。',
            err_duplicate_anim_name: '动画名重复：「{name}」。',
            err_duplicate_display_bone: '大纲里有重名骨骼：「{name}」。',
            err_nested_participant_root: '角色根组必须在大纲顶层。',
            err_global_rotation: '{role} / {bone} 使用了全局旋转，请改用局部旋转或角色根组。',
            err_invalid_time: '无效时间：{time}。',
            err_empty_keyframe: '关键帧没有数值。',
            err_unsupported_lerp: '运行端不支持插值「{mode}」。',
            err_vector_length: '向量需要 3 个数字 [X, Y, Z]。',
            err_numeric_required: '角色轨道只支持数值关键帧。',
            err_invalid_coords: '请填写有效的 X、Y、Z 数值。',
            err_event_empty: '请填写事件名。',
            err_invalid_json: 'JSON 解析失败：{message}',
            err_not_animcue_file: '文件里没有 animations 字段。',
            err_vanilla_offline: '暂时连不上 CEM 模板库，可以先导入本地 .bbmodel 或 .geo.json。',
            err_vanilla_missing: '找不到模板「{id}」。',
            err_vanilla_no_format: '当前 Blockbench 不支持 OptiFine 实体模板。',
            err_vanilla_select: '请先选一个模板。',
            err_no_camera: '请先添加镜头。',
            err_camera_invalid_channel: '镜头 / {channel}：{message}',
            err_emote_needs_pal: '导入 .emote 需要安装「PAL Bend Player Tools」插件。',
            panel_adaptive_heading: '自适应与流转',
            panel_adaptive_no_clip: '请先新建或选中一个动画，再配置混合、锚点、Warp、IK 与分支。',
            adaptive_blend: '进退场混合',
            adaptive_blend_off: '未启用（直接切换）',
            adaptive_blend_summary: '入 {in}s · 出 {out}s ({mode})',
            adaptive_anchors: '动态目标锚点',
            adaptive_anchors_empty: '暂无目标锚点',
            adaptive_warp: 'Motion Warping',
            adaptive_warp_empty: '暂无扭曲窗口',
            adaptive_ik: 'IK 逆向运动学',
            adaptive_ik_empty: '暂无 IK 约束',
            adaptive_branches: '条件分支',
            adaptive_branches_empty: '暂无分支规则',
            adaptive_preset_grab: '一键通用抓取模板',
            adaptive_preset_grab_tip: '自动在两个角色间生成 锚点 + Motion Warping + 双手与躯干 IK + 进退场混合。',
            menu_adaptive_root: '自适应（Warp / IK / 锚点）',
            menu_edit_blend: '场景混合设置...',
            menu_manage_anchors: '管理动态目标锚点...',
            menu_manage_warp: '管理 Motion Warping...',
            menu_manage_ik: '管理 IK 约束...',
            menu_manage_branches: '管理条件分支...',
            menu_preset_grab: '一键生成通用抓取模板...',
            dialog_blend_title: '场景进退场混合',
            field_blend_in: '入场混合时长 (秒)',
            field_blend_in_curve: '入场缓动曲线',
            field_blend_out: '退场混合时长 (秒)',
            field_blend_out_curve: '退场缓动曲线',
            field_blend_out_mode: '退场模式',
            field_blend_root: '混合根位移',
            field_blend_bones: '混合骨骼姿态',
            field_blend_camera: '混合镜头',
            dialog_anchors_title: '动态目标锚点（{clip}）',
            dialog_anchor_edit: '目标锚点',
            field_anchor_id: '锚点 ID',
            field_anchor_role: '目标角色',
            field_anchor_bone: '目标骨骼（可选）',
            field_anchor_offset: '骨骼局部偏移 (模型像素)',
            field_anchor_semantic: '语义部位（可选）',
            field_anchor_fallback: '回退语义部位',
            field_anchor_clearance: '自动计算防穿模站距',
            field_anchor_margin: '站距余量 (格)',
            field_anchor_ground_snap: '贴合目标地面高度 (ground_snap)',
            dialog_warp_title: 'Motion Warping — {role}',
            dialog_warp_edit: '根运动扭曲窗口',
            field_warp_id: '窗口 ID',
            field_warp_start: '起始时间 (秒)',
            field_warp_end: '结束时间 (秒)',
            field_warp_target: '目标锚点 ID',
            field_warp_mode: '扭曲模式',
            field_warp_axes: '生效轴向',
            field_warp_yaw: '同步扭曲朝向 (Yaw)',
            field_warp_arc: '弧长加权（静止帧防滑步）',
            field_warp_max_dist: '最大修正距离 (格)',
            field_warp_collision: '碰撞策略',
            dialog_ik_title: 'IK 逆向运动学 — {role}',
            dialog_ik_edit: 'IK 约束',
            field_ik_id: '约束 ID',
            field_ik_type: '求解器类型',
            field_ik_chain: '骨骼链（英文逗号分隔）',
            field_ik_weights: '链权重（可选，Aim 用）',
            field_ik_target: '目标锚点 ID',
            field_ik_pole: '极向量方向 [X, Y, Z]',
            field_ik_weight: '权重曲线（如 0.15:0, 0.35:1, 0.9:1, 1.1:0）',
            field_ik_max_yaw: '最大偏航角 (度，Aim)',
            field_ik_max_pitch: '最大俯仰角 (度，Aim)',
            field_ik_iterations: '最大迭代次数 (FABRIK)',
            dialog_branches_title: '条件分支规则（{clip}）',
            dialog_branch_edit: '分支规则',
            field_branch_id: '分支 ID',
            field_branch_trigger: '触发时机',
            field_branch_marker: '事件标记名（marker 模式）',
            field_branch_start: '窗口起始 (秒)',
            field_branch_end: '窗口结束 (秒)',
            field_branch_condition: '条件键名',
            field_branch_target: '目标动画（动画名或 文件路径#动画名）',
            field_branch_blend: '跨淡时长 (秒)',
            field_branch_priority: '优先级（越大越优先）',
            dialog_preset_grab_title: '一键生成通用抓取模板（Warp + 锚点 + IK）',
            field_preset_attacker: '发起方角色',
            field_preset_victim: '目标方角色',
            field_preset_contact: '接触抓取时刻 (秒)',
            field_preset_release: '松手释放时刻 (秒)',
            btn_add_item: '新增',
            btn_edit_item: '编辑',
            btn_delete_item: '删除',
            btn_close: '完成',
            msg_saved_adaptive: '已保存自适应配置。',
            msg_preset_grab_applied: '已生成通用抓取配置（{attacker} -> {victim}）。',
            err_duplicate_anchor: '锚点 ID 重复：「{id}」。',
            err_anchor_needs_role_or_pos: '锚点「{id}」需要指定目标角色或显式坐标。',
            err_duplicate_warp: '角色「{role}」的 motion_warping ID 重复：「{id}」。',
            err_duplicate_ik: '角色「{role}」的 IK ID 重复：「{id}」。',
            err_duplicate_branch: '分支 ID 重复：「{id}」。',
            err_branch_needs_marker: '标记触发分支「{id}」需要填写标记名。',
            err_invalid_window: '「{id}」的时间窗口无效。',
            err_weight_curve_format: '权重曲线格式须为单个数字或「时间:权重, ...」。',
            err_preset_distinct_roles: '请选择两个不同的角色。',
            adaptive_fsm: '状态机与 QTE',
            adaptive_fsm_summary: '已配置 {count} 个状态节点',
            adaptive_fsm_empty: '未配置状态机（单段播放）',
            adaptive_matcher: '动态场景匹配',
            adaptive_matcher_on: '已启用自动匹配条件',
            adaptive_matcher_off: '手动指定 SceneId 触发',
            adaptive_sockets: '6DoF 挂点 (Sockets)',
            adaptive_sockets_empty: '暂无自定义挂点',
            btn_toggle_gizmos: '3D 标记',
            btn_live_ik: '实时 IK',
            btn_dummy_scale: '假人体型',
            btn_quick_sync: '快捷同步',
            dialog_fsm_title: '场景状态机节点图与 QTE 编辑器',
            btn_fsm_qte_template: '插入抓取 + 挣扎 QTE 模板',
            dialog_matcher_title: '动态场景匹配条件',
            field_match_enabled: '启用动态场景匹配元数据',
            field_match_sector: '相对方位扇区',
            field_match_min_dist: '最小水平距离（格）',
            field_match_max_dist: '最大水平距离（格）',
            field_match_min_height: '目标最小身高（格）',
            field_match_max_height: '目标最大身高（格）',
            field_match_req_env: '必需环境标签（逗号分隔）',
            dialog_sockets_title: '6DoF 命名挂点 (Sockets)',
            field_sockets_json: '挂点列表 JSON 数组',
            dialog_quick_sync_title: '快捷同步导出到游戏资源目录',
            field_quick_sync_path: '目标 .animation.json 完整路径',
            msg_quick_synced: '已同步导出至 {path}。'
        }
    };

    function keyOf(key) {
        return `${PREFIX}.${key}`;
    }

    function code() {
        if (typeof Language !== 'undefined' && Language?.code) return String(Language.code).toLowerCase();
        if (typeof navigator !== 'undefined') {
            const raw = (navigator.languages && navigator.languages[0]) || navigator.language;
            if (raw) return String(raw).toLowerCase().replace(/-\w+$/, '');
        }
        return 'en';
    }

    function register() {
        if (typeof Language === 'undefined' || typeof Language.addTranslations !== 'function') return;
        const wrap = table => Object.fromEntries(Object.entries(table).map(([k, v]) => [keyOf(k), v]));
        Language.addTranslations('en', wrap(DICT.en));
        Language.addTranslations('zh', wrap(DICT.zh));
        Language.addTranslations('zh_tw', wrap(DICT.zh));
    }

    function fallback(key) {
        const table = code().startsWith('zh') ? DICT.zh : DICT.en;
        return table[key] ?? DICT.en[key] ?? key;
    }

    function t(key, params = {}) {
        const fb = fallback(key);
        const template = typeof tl === 'function' ? tl(keyOf(key), undefined, fb) : fb;
        return String(template).replace(/\{(\w+)\}/g, (_m, name) => (params[name] === undefined ? '' : String(params[name])));
    }

    return {register, t, code, keyOf};
})();

const PalBridge = (() => {
    const HELPER_SUFFIX = '_bend';
    const BEND_HELPERS = {
        torso: 'torso_bend',
        right_arm: 'right_arm_bend',
        left_arm: 'left_arm_bend',
        right_leg: 'right_leg_bend',
        left_leg: 'left_leg_bend'
    };
    const DRAGONCORE_MARKERS = new Set([
        'Body_Lower', 'Right_Arm_Lower', 'Left_Arm_Lower', 'Right_Leg_Lower', 'Left_Leg_Lower'
    ]);
    const listeners = new Set();
    let boundReady = null;
    let boundUnload = null;

    function api() {
        return globalThis.PalBendPlayerToolsAPI?.apiVersion >= 1 ? globalThis.PalBendPlayerToolsAPI : null;
    }

    function isAvailable() {
        return Boolean(api());
    }

    function version() {
        return api()?.version || '';
    }

    function notify() {
        for (const fn of listeners) {
            try { fn(isAvailable()); } catch (error) { console.warn('[AnimCue] PalBridge listener error', error); }
        }
    }

    function onChange(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    }

    function register() {
        if (typeof Blockbench !== 'undefined' && typeof Blockbench.on === 'function') {
            boundReady = () => notify();
            boundUnload = () => notify();
            Blockbench.on('pal_bend_player_tools_ready', boundReady);
            Blockbench.on('pal_bend_player_tools_unloaded', boundUnload);
        }
        return {
            delete() {
                if (typeof Blockbench !== 'undefined' && typeof Blockbench.removeListener === 'function') {
                    if (boundReady) Blockbench.removeListener('pal_bend_player_tools_ready', boundReady);
                    if (boundUnload) Blockbench.removeListener('pal_bend_player_tools_unloaded', boundUnload);
                }
                boundReady = null;
                boundUnload = null;
                listeners.clear();
            }
        };
    }

    function collectSubtreeEntries(rootGroup) {
        const entries = [];
        function walk(group, parentOriginal) {
            for (const child of group.children ?? []) {
                if (!(child instanceof Group)) continue;
                const name = child[Participants.boneKey] || child.name;
                entries.push({
                    name,
                    parentName: parentOriginal || null,
                    origin: Array.isArray(child.origin) ? child.origin.slice(0, 3) : [0, 0, 0]
                });
                walk(child, name);
            }
        }
        walk(rootGroup, null);
        return entries;
    }

    function collectPrimaryEntries() {
        const entries = [];
        function walk(nodes, parentOriginal) {
            for (const node of nodes ?? []) {
                if (!(node instanceof Group)) continue;
                if (node[Participants.slotKey]?.role || node[SceneCameraRig.cameraKey]) continue;
                const name = node.name;
                entries.push({
                    name,
                    parentName: parentOriginal || null,
                    origin: Array.isArray(node.origin) ? node.origin.slice(0, 3) : [0, 0, 0]
                });
                walk(node.children, name);
            }
        }
        walk(Outliner.root, null);
        return entries;
    }

    function fallbackDetectEntries(entries) {
        const names = new Set(entries.map(item => String(item.name || '').trim()));
        const lower = new Set(Array.from(names, n => n.toLowerCase()));
        if (Array.from(names).some(n => DRAGONCORE_MARKERS.has(n))) {
            return {preset: 'dragoncore', rig: null, hasBendHelpers: true, source: 'builtin_fallback'};
        }
        const hasHelper = Object.values(BEND_HELPERS).some(h => lower.has(h));
        if (hasHelper) {
            return {preset: 'player', rig: null, hasBendHelpers: true, source: 'builtin_fallback'};
        }
        return null;
    }

    function detectEntries(entries) {
        const bridge = api();
        if (bridge) {
            const detected = bridge.detectRig(entries);
            if (detected) return {...detected, source: 'pal_plugin'};
        }
        return fallbackDetectEntries(entries);
    }

    function detectParticipantRig(rootGroup) {
        if (!rootGroup) return null;
        const slot = rootGroup[Participants.slotKey];
        if (slot?.rigMode === 'generic') return null;
        const detected = detectEntries(collectSubtreeEntries(rootGroup));
        if (slot?.rigMode === 'pal_player') {
            return detected || {preset: 'player', rig: api()?.getPresetRig('player') || null, hasBendHelpers: true, source: isAvailable() ? 'pal_plugin' : 'builtin_fallback'};
        }
        if (slot?.rigMode === 'pal_dragoncore') {
            return detected || {preset: 'dragoncore', rig: api()?.getPresetRig('dragoncore') || null, hasBendHelpers: true, source: isAvailable() ? 'pal_plugin' : 'builtin_fallback'};
        }
        return detected;
    }

    function detectPrimaryRig() {
        if (typeof Project === 'undefined' || !Project) return null;
        const marker = Project.pal_bend_player_tools_rig;
        const entries = collectPrimaryEntries();
        const detected = detectEntries(entries);
        if (marker === 'dragoncore' || marker === 'dragoncore_compatible') {
            return detected || {preset: 'dragoncore', rig: api()?.getPresetRig('dragoncore') || null, hasBendHelpers: true, source: isAvailable() ? 'pal_plugin' : 'builtin_fallback'};
        }
        if (marker === 'player') {
            return detected || {preset: 'player', rig: api()?.getPresetRig('player') || null, hasBendHelpers: true, source: isAvailable() ? 'pal_plugin' : 'builtin_fallback'};
        }
        return detected;
    }

    function getPresetGeometry(preset) {
        const bridge = api();
        if (!bridge) throw new Error(Locale.t('msg_pal_plugin_required'));
        return bridge.getPresetGeometry(preset);
    }

    function getDefaultTexture() {
        const bridge = api();
        return bridge ? bridge.getDefaultTexture() : null;
    }

    function parseAxis(value, fallback = 0) {
        if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (!trimmed) return fallback;
            const n = Number(trimmed);
            return Number.isFinite(n) ? n : trimmed;
        }
        return fallback;
    }

    function negateAxis(value) {
        if (typeof value === 'number') return cleanZero(-value);
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (trimmed.startsWith('-(') && trimmed.endsWith(')')) return trimmed.slice(2, -1).trim();
            return `-(${trimmed})`;
        }
        return 0;
    }

    function mirrorVec3(vec, channel) {
        const fb = channel === 'scale' ? 1 : 0;
        const out = [parseAxis(vec[0], fb), parseAxis(vec[1], fb), parseAxis(vec[2], fb)];
        if (channel === 'rotation' || channel === 'bend') {
            out[0] = negateAxis(out[0]);
            out[1] = negateAxis(out[1]);
        } else if (channel === 'position') {
            out[0] = negateAxis(out[0]);
        }
        return out;
    }

    function cleanZero(n) {
        return Math.abs(n) < 1e-6 ? 0 : Math.round(n * 1e6) / 1e6;
    }

    function mapCurveVec3(curve, transform) {
        if (Array.isArray(curve)) return transform(curve);
        if (typeof curve === 'number' || typeof curve === 'string') return transform([curve, 0, 0]);
        if (!curve || typeof curve !== 'object') return curve;
        if (Object.hasOwn(curve, 'pre') || Object.hasOwn(curve, 'post') || Object.hasOwn(curve, 'vector')) {
            const out = {};
            if (curve.pre !== undefined) out.pre = mapCurveVec3(curve.pre, transform);
            if (curve.post !== undefined) out.post = mapCurveVec3(curve.post, transform);
            else if (curve.vector !== undefined) out.post = mapCurveVec3(curve.vector, transform);
            if (curve.lerp_mode !== undefined) out.lerp_mode = curve.lerp_mode;
            return out;
        }
        const result = {};
        for (const [t, frame] of Object.entries(curve)) {
            result[t] = mapCurveVec3(frame, transform);
        }
        return result;
    }

    function fallbackExportBones(bones) {
        const out = {};
        let needsMoreRotation = false;
        const copy = structuredClone(bones || {});
        for (const [rawName, track] of Object.entries(copy)) {
            const name = rawName.toLowerCase();
            if (name.endsWith(HELPER_SUFFIX)) continue;
            const target = {};
            for (const ch of ['position', 'rotation', 'scale', 'bend']) {
                if (track[ch] !== undefined) target[ch] = mapCurveVec3(track[ch], v => mirrorVec3(v, ch));
            }
            if (Object.keys(target).length) out[name] = target;
        }
        for (const [rawName, track] of Object.entries(copy)) {
            const name = rawName.toLowerCase();
            if (!name.endsWith(HELPER_SUFFIX) || track.rotation === undefined) continue;
            const base = name.slice(0, -HELPER_SUFFIX.length);
            const bendCurve = mapCurveVec3(track.rotation, v => {
                const mirrored = mirrorVec3(v, 'bend');
                if (typeof mirrored[1] === 'string' || Math.abs(mirrored[1]) > 1e-6
                    || typeof mirrored[2] === 'string' || Math.abs(mirrored[2]) > 1e-6) {
                    needsMoreRotation = true;
                }
                return mirrored;
            });
            out[base] = out[base] || {};
            out[base].bend = bendCurve;
        }
        return {bones: out, format: needsMoreRotation ? 'more_rotation' : 'pal_original', needsMoreRotation};
    }

    function exportTracks(animationName, bones, rigInfo, options = {}) {
        const bridge = api();
        if (bridge) {
            return bridge.exportBoneTracks(animationName, bones, {
                preset: rigInfo?.preset || 'player',
                rig: rigInfo?.rig || undefined,
                length: options.length ?? 0,
                loop: options.loop,
                animcueStrict: options.animcueStrict !== false,
                preserveBodyRoot: Boolean(options.preserveBodyRoot)
            });
        }
        return fallbackExportBones(bones);
    }

    function fallbackImportBones(inputData) {
        if (inputData?.emote) throw new Error(Locale.t('err_emote_needs_pal'));
        const animations = {};
        for (const [name, anim] of Object.entries(inputData?.animations ?? {})) {
            const bones = {};
            for (const [rawName, track] of Object.entries(anim?.bones ?? {})) {
                const boneName = rawName.toLowerCase();
                const out = {};
                for (const ch of ['position', 'rotation', 'scale']) {
                    if (track[ch] !== undefined) out[ch] = mapCurveVec3(track[ch], v => mirrorVec3(v, ch));
                }
                if (Object.keys(out).length) bones[boneName] = out;
                if (track.bend !== undefined) {
                    const helper = BEND_HELPERS[boneName] || (boneName + HELPER_SUFFIX);
                    const bendTrack = track.bend?.rotation !== undefined ? track.bend.rotation : track.bend;
                    bones[helper] = bones[helper] || {};
                    bones[helper].rotation = mapCurveVec3(bendTrack, v => mirrorVec3(v, 'bend'));
                }
            }
            animations[name] = {...anim, bones};
        }
        return {animations, profile: 'builtin_fallback', profileLabel: Locale.t('badge_pal_standalone')};
    }

    function importTracks(inputData, rigInfo, options = {}) {
        const bridge = api();
        if (bridge) {
            return bridge.importBoneTracks(inputData, {
                targetPreset: rigInfo?.preset || 'player',
                targetRig: rigInfo?.rig || undefined,
                fileName: options.fileName || 'animation'
            });
        }
        return fallbackImportBones(inputData);
    }

    return {
        register,
        onChange,
        isAvailable,
        version,
        detectParticipantRig,
        detectPrimaryRig,
        getPresetGeometry,
        getDefaultTexture,
        exportTracks,
        importTracks
    };
})();

const SceneProject = (() => {
    const formatId = 'animcue_scene';

    function register() {
        const format = new ModelFormat(formatId, {
            ...Formats.free,
            id: formatId,
            name: Locale.t('format_name'),
            description: Locale.t('format_description'),
            icon: 'movie_creation',
            category: 'minecraft',
            show_on_start_screen: true,
            show_in_new_list: true,
            single_texture: false,
            single_texture_default: false,
            per_texture_uv_size: true,
            box_uv: false,
            optional_box_uv: true,
            bone_rig: true,
            centered_grid: true,
            rotate_cubes: true,
            animation_mode: true,
            animation_files: true,
            texture_meshes: true,
            bone_binding_expression: true,
            molang: true,
            codec: Codecs.project,
            animation_codec: AnimationCodec.codecs.bedrock
        });
        format.new = () => {
            createBlankScene();
            return true;
        };
        return format;
    }

    function createBlankScene() {
        newProject(Formats[formatId]);
        Project.name = 'animcue_scene';
        Project.saved = false;
        Blockbench.showQuickMessage(Locale.t('msg_scene_created'), 2600);
        StudioPanel.refresh();
    }

    function ensureMultiTextureScene() {
        if (!Format?.single_texture) return false;
        const original = Project;
        const activeTexture = Texture.getDefault()?.uuid;
        const preservedPalRig = original.pal_bend_player_tools_rig || '';
        const suffix = Locale.code().startsWith('zh') ? ' · 合拍' : ' · AnimCue';
        const baseName = original.name || Locale.t('panel_subject_unnamed');
        const label = baseName.endsWith(suffix) ? baseName : baseName + suffix;
        const snapshot = Codecs.project.compile({raw: true, bitmaps: true, absolute_paths: true});
        snapshot.meta.backup = true;
        for (const animation of snapshot.animations ?? []) delete animation.path;
        for (const controller of snapshot.animation_controllers ?? []) delete controller.path;
        Codecs.project.load(snapshot, {path: original.save_path || '', no_file: true});
        if (Project === original) throw new Error(Locale.t('err_scene_copy_failed'));
        Texture.all.find(texture => texture.uuid === activeTexture)?.select();
        Formats[formatId].convertTo();
        if (preservedPalRig) Project.pal_bend_player_tools_rig = preservedPalRig;
        Project.name = label;
        Project.saved = false;
        Blockbench.showQuickMessage(Locale.t('msg_scene_copied', {name: label}), 4200);
        return true;
    }

    function captureModeState() {
        return {
            modeId: Mode?.selected?.id || null,
            clipName: Animation?.selected?.name || null,
            time: typeof Timeline !== 'undefined' ? (Timeline.time || 0) : 0,
            wasPlaying: typeof Timeline !== 'undefined' && Boolean(Timeline.playing)
        };
    }

    function enterSafeEditMode(state) {
        if (state.wasPlaying && typeof Timeline !== 'undefined' && typeof Timeline.pause === 'function') {
            Timeline.pause();
        }
        if (typeof Modes !== 'undefined' && !Modes.edit && Modes.options?.edit && Format?.edit_mode !== false) {
            Modes.options.edit.select();
        }
    }

    function restoreModeState(state) {
        if (!state?.modeId || typeof Modes === 'undefined') return;
        const targetMode = Modes.options?.[state.modeId];
        if (!targetMode || Mode?.selected === targetMode) {
            if (Modes.animate && Animation?.selected && typeof Animator !== 'undefined') Animator.preview();
            return;
        }
        if (state.modeId === 'animate' && !Format?.animation_mode) return;
        if (typeof targetMode.condition === 'function' && !targetMode.condition()) return;
        targetMode.select();
        if (state.modeId === 'animate') {
            const clip = (state.clipName && Animation.all.find(a => a.name === state.clipName))
                || Animation.selected
                || Animation.all[0];
            if (clip) clip.select();
            if (typeof Timeline !== 'undefined' && typeof Timeline.setTime === 'function') {
                Timeline.setTime(state.time);
            }
            if (typeof Animator !== 'undefined') Animator.preview();
        }
    }

    function withEditMode(fn) {
        const state = captureModeState();
        enterSafeEditMode(state);
        try {
            return fn();
        } finally {
            restoreModeState(state);
        }
    }

    async function withEditModeAsync(fn) {
        const state = captureModeState();
        enterSafeEditMode(state);
        try {
            return await fn();
        } finally {
            restoreModeState(state);
        }
    }

    return {register, createBlankScene, ensureMultiTextureScene, withEditMode, withEditModeAsync, formatId};
})();

const SceneCameraRig = (() => {
    const cameraKey = 'animcue_camera';

    function register() {
        return new Property(Group, 'boolean', cameraKey, {default: false});
    }

    function find() {
        return Group.all.find(group => Boolean(group[cameraKey])) || null;
    }

    function add() {
        const existing = find();
        if (existing) {
            existing.select();
            return existing;
        }
        const camera = SceneProject.withEditMode(() => {
            const undoGroups = [];
            const undoElements = [];
            Undo.initEdit({outliner: true, groups: undoGroups, elements: undoElements, selection: true});
            const cam = new Group({
                name: 'animcue_camera',
                origin: [0, 0, 0],
                rotation: [0, 0, 0],
                color: 5,
                export: false
            }).init();
            cam[cameraKey] = true;

            // Lightweight non-exported camera body & lens guide placed behind z=0 so lookThrough() at origin is never occluded.
            const body = new Cube({
                name: 'camera_body',
                from: [-2.5, -1.8, -6.5],
                to: [2.5, 1.8, -2],
                color: 5,
                export: false
            }).addTo(cam).init();
            const lens = new Cube({
                name: 'camera_lens',
                from: [-1.2, -1.2, -2],
                to: [1.2, 1.2, -0.3],
                color: 5,
                export: false
            }).addTo(cam).init();
            const top = new Cube({
                name: 'camera_top',
                from: [-0.9, 1.8, -5.5],
                to: [0.9, 2.8, -2.8],
                color: 5,
                export: false
            }).addTo(cam).init();
            for (const cube of [body, lens, top]) {
                for (const face of Object.values(cube.faces ?? {})) face.texture = false;
            }

            cam.isOpen = false;
            undoGroups.push(cam);
            undoElements.push(body, lens, top);
            cam.select();
            Undo.finishEdit('Add AnimCue scene camera');
            Canvas.updateAll();
            return cam;
        });

        if (Animation.selected) {
            const track = Animation.selected.getBoneAnimator(camera);
            if (!track.position.length) track.createKeyframe({x: 0, y: 26, z: -48}, 0, 'position', false);
            track.addToTimeline();
            if (Modes.animate) Animator.preview();
        }
        Blockbench.showQuickMessage(Locale.t('msg_camera_added'), 3000);
        StudioPanel.refresh();
        return camera;
    }

    function remove() {
        const camera = find();
        if (!camera) return;
        SceneProject.withEditMode(() => {
            const groups = [camera];
            const elements = camera.children.slice();
            const animations = (Animation.all ?? []).filter(clip => Boolean(clip.animators?.[camera.uuid]));
            Undo.initEdit({outliner: true, groups, elements, selection: true, animations});
            for (const clip of animations) {
                if (clip.animators?.[camera.uuid]) clip.removeAnimator(camera.uuid);
            }
            camera.remove(false);
            groups.length = 0;
            elements.length = 0;
            Undo.finishEdit('Remove AnimCue scene camera');
            Canvas.updateAllBones?.();
        });
        StudioPanel.refresh();
    }

    function focusForAnimate() {
        const camera = find() || add();
        const clip = Animation.selected || Participants.ensureDefaultAnimation();
        Modes.options.animate.select();
        clip.select();
        if (Timeline.playing) Timeline.pause();
        camera.select();
        const track = clip.getBoneAnimator(camera);
        track.addToTimeline();
        track.expanded = true;
        BarItems.move_tool?.select();
        Animator.preview();
    }

    function lookThrough() {
        const camera = find();
        if (!camera) throw new Error(Locale.t('err_no_camera'));
        const preview = Preview.selected;
        if (!preview?.camera || !preview?.controls) return;
        if (Modes.animate && Animation.selected) Animator.preview();
        camera.mesh.updateWorldMatrix(true, false);
        const worldPos = new THREE.Vector3();
        const worldQuat = new THREE.Quaternion();
        camera.mesh.getWorldPosition(worldPos);
        camera.mesh.getWorldQuaternion(worldQuat);
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(worldQuat).normalize();
        const target = worldPos.clone().addScaledVector(forward, 24);
        preview.camera.position.copy(worldPos);
        preview.controls.target.copy(target);
        preview.controls.update();
        const sec = Math.round((Timeline.time || 0) * 100) / 100;
        Blockbench.showQuickMessage(Locale.t('msg_camera_aligned', {time: sec}), 2200);
    }

    return {register, find, add, remove, focusForAnimate, lookThrough, cameraKey};
})();

const Participants = (() => {
    const slotKey = 'animcue_participant';
    const boneKey = 'animcue_bone_name';
    const effectRoleKey = 'animcue_role';
    const resourceId = /^[a-z0-9_.-]+:[a-z0-9/._-]+$/;

    function register() {
        const props = [
            new Property(Group, 'object', slotKey),
            new Property(Group, 'string', boneKey)
        ];
        if (typeof KeyframeDataPoint !== 'undefined') {
            props.push(new Property(KeyframeDataPoint, 'string', effectRoleKey));
        }
        return props;
    }

    function roots() {
        return Outliner.root.filter(node => node instanceof Group && Boolean(node[slotKey]?.role));
    }

    function findByRole(role) {
        return roots().find(group => group[slotKey]?.role === role) || null;
    }

    function rootOf(node) {
        let current = node;
        while (current && current !== 'root') {
            if (current instanceof Group && current.parent === 'root' && current[slotKey]?.role) return current;
            current = current.parent;
        }
        return null;
    }

    function selectedRoot() {
        const found = rootOf(Group.first_selected ?? Outliner.selected[0]);
        if (!found) throw new Error(Locale.t('err_select_participant'));
        return found;
    }

    function uniqueRole(base) {
        const clean = String(base || 'actor')
            .toLowerCase()
            .replace(/[^a-z0-9_.-]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'actor';
        const stem = clean === 'primary' ? 'actor' : clean;
        const existing = new Set(roots().map(group => group[slotKey]?.role));
        if (!existing.has(stem)) return stem;
        let idx = 2;
        while (existing.has(`${stem}_${idx}`)) idx += 1;
        return `${stem}_${idx}`;
    }

    function guessDefaults(fileName, data) {
        const stem = String(fileName || 'actor')
            .split(/[\\/]/)
            .pop()
            .replace(/(\.geo\.json|\.bbmodel|\.json)$/i, '');
        const groupNames = collectRawGroupNames(data);
        const lower = new Set(groupNames.map(n => n.toLowerCase()));
        const isDragoncore = groupNames.some(n => n === 'Body_Lower' || n === 'Right_Arm_Lower');
        const isPalPlayer = isDragoncore || (lower.has('torso_bend') && lower.has('right_arm_bend'));
        const isVanillaPlayer = lower.has('head') && lower.has('left_arm') && lower.has('right_arm') && lower.has('left_leg');
        if (isPalPlayer || isVanillaPlayer) {
            return {
                role: uniqueRole(isPalPlayer ? 'player' : stem),
                type: 'entity',
                id: 'minecraft:player',
                rigMode: isDragoncore ? 'pal_dragoncore' : (isPalPlayer ? 'pal_player' : 'auto')
            };
        }
        const safePath = stem.toLowerCase().replace(/[^a-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '') || 'actor';
        return {
            role: uniqueRole(safePath),
            type: 'model',
            id: `minecraft:${safePath}`,
            rigMode: 'auto'
        };
    }

    function collectRawGroupNames(data) {
        const names = [];
        if (Array.isArray(data?.groups)) {
            for (const g of data.groups) if (g?.name) names.push(g.name);
        } else if (Array.isArray(data?.outliner)) {
            const walk = list => {
                for (const item of list ?? []) {
                    if (item && typeof item === 'object') {
                        if (item.name) names.push(item.name);
                        walk(item.children);
                    }
                }
            };
            walk(data.outliner);
        } else if (Array.isArray(data?.['minecraft:geometry'])) {
            for (const bone of data['minecraft:geometry'][0]?.bones ?? []) {
                if (bone?.name) names.push(bone.name);
            }
        }
        return names;
    }

    function describe(input, editing) {
        const role = String(input.role ?? '').trim();
        const id = String(input.id ?? '').trim();
        const type = input.type || 'model';
        const rigMode = ['auto', 'generic', 'pal_player', 'pal_dragoncore'].includes(input.rigMode)
            ? input.rigMode : 'auto';
        if (!role || role === 'primary') throw new Error(Locale.t('err_role_invalid'));
        if (!['model', 'entity', 'block', 'item'].includes(type)) throw new Error(Locale.t('err_type_invalid'));
        if (!resourceId.test(id)) throw new Error(Locale.t('err_id_invalid'));
        if (roots().some(group => group !== editing && group[slotKey].role === role)) {
            throw new Error(Locale.t('err_role_duplicate', {role}));
        }
        if (!editing && roots().length >= 64) throw new Error(Locale.t('err_max_participants'));
        return {role, type, id, rigMode};
    }

    function importProject(data, path, input, options = {}) {
        const slot = describe(input);
        if (!data?.meta || !Array.isArray(data.outliner) || !Array.isArray(data.elements ?? data.cubes)) {
            throw new Error(Locale.t('err_invalid_bbmodel'));
        }
        if (!data.outliner.length) throw new Error(Locale.t('err_empty_model'));

        const source = structuredClone(data);
        const sourceFormat = Formats[source.meta.model_format]
            ?? (source.meta.bone_rig ? Formats.bedrock_old : Formats.java_block);
        const model = {
            meta: source.meta,
            resolution: source.resolution ?? {width: 16, height: 16},
            elements: source.elements ?? source.cubes,
            textures: source.textures ?? [],
            texture_groups: source.texture_groups,
            outliner: source.outliner,
            groups: source.groups
        };

        const group = SceneProject.withEditMode(() => {
            SceneProject.ensureMultiTextureScene();

            const uuid = guid();
            const used = new Set(Group.all.map(g => g.name));
            const displayName = uniqueName(slot.role, used);
            const anchor = {
                name: displayName,
                uuid,
                origin: [0, 0, 0],
                rotation: [0, 0, 0],
                [slotKey]: slot
            };
            const sourceNames = new Set();

            function tag(g) {
                const original = g[boneKey] || g.name;
                if (!original || original === 'interactive_animation:root' || sourceNames.has(original)) {
                    throw new Error(Locale.t('err_duplicate_bone', {name: original}));
                }
                if (g[slotKey]?.role) throw new Error(Locale.t('err_nested_scene'));
                sourceNames.add(original);
                g[boneKey] = original;
                g.name = uniqueName(displayName + '_' + original, used);
            }

            if (Array.isArray(model.groups)) {
                model.groups.forEach(tag);
                model.groups.push(anchor);
                model.outliner = [{uuid, children: model.outliner}];
            } else {
                const walk = nodes => {
                    for (const node of nodes ?? []) {
                        if (typeof node !== 'object' || !node) continue;
                        tag(node);
                        walk(node.children);
                    }
                };
                walk(model.outliner);
                model.outliner = [{...anchor, children: model.outliner}];
            }

            preserveTextures(model, sourceFormat);
            for (const element of model.elements) {
                if (element.type && !OutlinerElement.isTypePermitted(element.type)) {
                    throw new Error(Locale.t('err_unsupported_element', {type: element.type}));
                }
            }
            Codecs.project.merge(model, path || '');
            const merged = Group.all.find(bone => bone.uuid === uuid);
            if (!merged || merged[slotKey]?.role !== slot.role) {
                throw new Error(Locale.t('err_create_participant_failed', {role: slot.role}));
            }
            return merged;
        });

        const offset = parseOffsetVector(options.initialOffset);
        if (offset && (offset[0] !== 0 || offset[1] !== 0 || offset[2] !== 0)) {
            const clip = Animation.selected || ensureDefaultAnimation();
            const track = clip.getBoneAnimator(group);
            track.createKeyframe({x: offset[0], y: offset[1], z: offset[2]}, 0, 'position', false);
            if (Modes.animate) Animator.preview();
        }

        Blockbench.showQuickMessage(Locale.t('msg_participant_added', {role: slot.role}), 2800);
        StudioPanel.refresh();
        return group;
    }

    async function compileBedrockGeometry(geoJson, textureInfo, targetProject) {
        if (Project !== targetProject) throw new Error(Locale.t('err_switch_back_project'));
        if (!Formats.bedrock || !Codecs.bedrock) throw new Error(Locale.t('err_invalid_bbmodel'));
        return SceneProject.withEditModeAsync(async () => {
            const existingProjects = new Set(ModelProject.all);
            try {
                newProject(Formats.bedrock);
                if (typeof Codecs.bedrock.parseGeometry === 'function' && Array.isArray(geoJson?.['minecraft:geometry'])) {
                    Codecs.bedrock.parseGeometry({object: structuredClone(geoJson['minecraft:geometry'][0])}, {
                        switch_to_existing_tab: false
                    });
                } else {
                    Codecs.bedrock.parse(structuredClone(geoJson), '');
                }
                if (textureInfo?.dataURL) {
                    const tex = new Texture({
                        name: textureInfo.name || 'texture.png',
                        keep_size: true,
                        uv_width: textureInfo.width || Project.texture_width || 64,
                        uv_height: textureInfo.height || Project.texture_height || 64
                    });
                    await new Promise(resolve => {
                        let done = false;
                        const finish = () => {
                            if (done) return;
                            done = true;
                            resolve();
                        };
                        tex.load_callback = finish;
                        tex.fromDataURL(textureInfo.dataURL).add(false);
                        if (tex.img?.complete && tex.img.naturalWidth > 0) finish();
                        setTimeout(finish, 1500);
                    });
                    for (const cube of Cube.all) cube.applyTexture(tex, true);
                    Canvas.updateAllFaces?.();
                }
                return Codecs.project.compile({raw: true, bitmaps: true});
            } finally {
                const leaked = ModelProject.all.filter(proj => !existingProjects.has(proj) && proj !== targetProject);
                for (const proj of leaked) {
                    try { await proj.close(true); } catch (error) { console.warn('[AnimCue] Failed to close scratch project', error); }
                }
                if (targetProject && ModelProject.all.includes(targetProject) && Project !== targetProject) {
                    targetProject.select();
                }
            }
        });
    }

    async function importBedrockGeometry(geoJson, fileName, textureInfo, input, options = {}) {
        const target = Project;
        const compiled = await compileBedrockGeometry(geoJson, textureInfo, target);
        if (Project !== target) throw new Error(Locale.t('err_switch_back_project'));
        return importProject(compiled, '', input, options);
    }

    async function importPalPlayer(preset, input, options = {}) {
        const geometry = PalBridge.getPresetGeometry(preset);
        const texture = PalBridge.getDefaultTexture();
        const rigMode = preset === 'dragoncore' ? 'pal_dragoncore' : 'pal_player';
        return importBedrockGeometry(geometry, `pal_${preset}.geo.json`, texture, {...input, rigMode}, options);
    }

    function preserveTextures(model, sourceFormat) {
        if (!sourceFormat?.per_texture_uv_size) {
            for (const texture of model.textures) {
                texture.uv_width = model.resolution.width;
                texture.uv_height = model.resolution.height;
            }
        }
        if (!sourceFormat?.single_texture) return;
        if (model.textures.length) return;
        model.meta.model_format = SceneProject.formatId;
        for (const element of model.elements) {
            for (const face of Object.values(element.faces ?? {})) {
                if (face.texture !== null) face.texture = false;
            }
        }
    }

    function uniqueName(input, used) {
        const name = String(input || '').replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'participant';
        let choice = name;
        let suffix = 2;
        while (used.has(choice)) choice = name + '_' + suffix++;
        used.add(choice);
        return choice;
    }

    function parseOffsetVector(value) {
        if (!value) return null;
        if (Array.isArray(value) && value.length === 3 && value.every(v => Number.isFinite(Number(v)))) {
            return value.map(Number);
        }
        return null;
    }

    function ensureDefaultAnimation() {
        if (Animation.selected) return Animation.selected;
        if (Animation.all.length) {
            Animation.all[0].select();
            return Animation.all[0];
        }
        const clip = new Animation({
            name: 'animation.scene.interaction',
            loop: 'once',
            length: 2,
            snapping: 20
        }).add();
        clip.select();
        return clip;
    }

    function openStartingFrame(root, animation, toolId = 'move_tool') {
        const clip = animation || ensureDefaultAnimation();
        Modes.options.animate.select();
        clip.select();
        if (Timeline.playing) Timeline.pause();
        Timeline.setTime(0);
        root.select();
        const track = clip.getBoneAnimator(root);
        track.addToTimeline();
        track.expanded = true;
        BarItems[toolId]?.select();
        return {track, clip};
    }

    function startingKey(track) {
        return track.position.find(key => Math.abs(key.time) < 0.00001) || null;
    }

    function placeInViewport(root) {
        const targetRoot = root || selectedRoot();
        const {track} = openStartingFrame(targetRoot, Animation.selected, 'move_tool');
        const key = startingKey(track) ?? track.createKeyframe(null, 0, 'position', true);
        key.select();
        Animator.preview();
        StudioPanel.refresh();
    }

    function edit(group, input) {
        const previousRole = group?.[slotKey]?.role;
        const slot = describe(input, group);
        Undo.initEdit({groups: [group], outliner: true});
        group[slotKey] = slot;
        if (previousRole && previousRole !== slot.role && typeof AdaptiveConfig !== 'undefined') {
            AdaptiveConfig.renameRole(previousRole, slot.role);
        }
        Undo.finishEdit('Edit AnimCue participant');
        StudioPanel.refresh();
    }

    function collectSubtree(root) {
        const groups = [];
        const elements = [];
        const walk = node => {
            if (node instanceof Group) {
                groups.push(node);
                for (const child of node.children ?? []) walk(child);
            } else if (node) {
                elements.push(node);
            }
        };
        walk(root);
        return {groups, elements};
    }

    function moveOrder(group, delta) {
        const list = roots();
        const index = list.indexOf(group);
        const nextIndex = index + delta;
        if (index < 0 || nextIndex < 0 || nextIndex >= list.length) return;
        const swapWith = list[nextIndex];
        const a = Outliner.root.indexOf(group);
        const b = Outliner.root.indexOf(swapWith);
        if (a < 0 || b < 0) return;
        SceneProject.withEditMode(() => {
            Undo.initEdit({outliner: true});
            Outliner.root.splice(a, 1);
            Outliner.root.splice(b, 0, group);
            Undo.finishEdit('Reorder AnimCue participants');
        });
        StudioPanel.refresh();
    }

    function toggleVisibility(group) {
        if (!group) return;
        Undo.initEdit({groups: [group], outliner: true});
        group.visibility = !group.visibility;
        Undo.finishEdit('Toggle AnimCue participant visibility');
        Canvas.updateVisibility?.();
        StudioPanel.refresh();
    }

    function duplicate(group) {
        const slot = group?.[slotKey];
        if (!slot?.role) return null;
        const role = uniqueRole(slot.role);
        const cloned = SceneProject.withEditMode(() => {
            const used = new Set(Group.all.map(g => g.name));
            const newRootName = uniqueName(role, used);
            const undoGroups = [];
            const undoElements = [];
            Undo.initEdit({outliner: true, groups: undoGroups, elements: undoElements, selection: true});
            const copy = group.duplicate();
            if (copy.parent !== 'root') copy.addTo('root');
            copy.name = newRootName;
            copy[slotKey] = {...slot, role};
            const renameChildren = parent => {
                for (const child of parent.children ?? []) {
                    if (!(child instanceof Group)) continue;
                    const orig = child[boneKey] || child.name;
                    child[boneKey] = orig;
                    child.name = uniqueName(newRootName + '_' + orig, used);
                    renameChildren(child);
                }
            };
            renameChildren(copy);
            const subtree = collectSubtree(copy);
            undoGroups.push(...subtree.groups);
            undoElements.push(...subtree.elements);
            copy.select();
            Undo.finishEdit('Duplicate AnimCue participant');
            Canvas.updateAll();
            return copy;
        });
        Blockbench.showQuickMessage(Locale.t('msg_participant_added', {role}), 2400);
        StudioPanel.refresh();
        return cloned;
    }

    function remove(group) {
        const role = group?.[slotKey]?.role;
        if (!role) return;
        SceneProject.withEditMode(() => {
            const {groups, elements} = collectSubtree(group);
            const groupUuids = new Set(groups.map(g => g.uuid));
            const animations = (Animation.all ?? []).filter(clip =>
                clip.animators && Object.keys(clip.animators).some(uuid => groupUuids.has(uuid))
            );
            Undo.initEdit({outliner: true, groups, elements, selection: true, animations});
            for (const clip of animations) {
                for (const uuid of groupUuids) {
                    if (clip.animators?.[uuid]) clip.removeAnimator(uuid);
                }
            }
            group.remove(false);
            groups.length = 0;
            elements.length = 0;
            Undo.finishEdit('Remove AnimCue participant');
            if (typeof AdaptiveConfig !== 'undefined') AdaptiveConfig.removeRole(role);
            Canvas.updateAllBones?.();
        });
        Blockbench.showQuickMessage(Locale.t('msg_participant_removed', {role}), 2400);
        StudioPanel.refresh();
    }

    function boneGroupMap(root) {
        const map = new Map();
        const walk = node => {
            for (const child of node.children ?? []) {
                if (!(child instanceof Group)) continue;
                const orig = child[boneKey] || child.name;
                map.set(orig, child);
                map.set(orig.toLowerCase(), child);
                walk(child);
            }
        };
        walk(root);
        return map;
    }

    return {
        register,
        roots,
        findByRole,
        rootOf,
        selectedRoot,
        uniqueRole,
        guessDefaults,
        describe,
        importProject,
        importBedrockGeometry,
        importPalPlayer,
        ensureDefaultAnimation,
        openStartingFrame,
        startingKey,
        placeInViewport,
        edit,
        moveOrder,
        toggleVisibility,
        duplicate,
        remove,
        boneGroupMap,
        slotKey,
        boneKey
    };
})();

const AdaptiveConfig = (() => {
    const PROP_KEY = 'animcue_adaptive';

    const SEMANTIC_POINTS = [
        'feet', 'waist', 'chest', 'front_chest', 'back', 'neck', 'head', 'eye',
        'left_shoulder', 'right_shoulder', 'left_hand', 'right_hand',
        'weapon_grip', 'weapon_tip', 'mount_seat'
    ];
    const WARP_MODES = ['hybrid_approach', 'skew_additive', 'scale_root_motion'];
    const WARP_AXES = ['xyz', 'xz', 'y'];
    const COLLISION_POLICIES = ['slide', 'detour', 'ignore', 'abort_blocked'];
    const MATCH_SECTORS = ['any', 'front', 'back', 'left', 'right'];
    const ENV_TAGS = ['on_ground', 'in_air', 'in_water', 'wall_behind_target', 'wall_ahead', 'ledge_ahead', 'clear_ceiling', 'no_hazard'];
    const FSM_PLAYBACK_MODES = ['once', 'looping'];
    const FSM_QTE_MODES = ['single_press', 'hold_duration', 'mash_count'];
    const FSM_TRIGGERS = ['on_marker', 'on_window', 'on_end', 'on_timeout', 'on_condition', 'on_qte_success', 'on_qte_fail'];
    const BLEND_CURVES = ['smoothstep', 'linear', 'cubic_in_out', 'ease_out_quad'];
    const BLEND_OUT_MODES = ['post_release', 'tail_fade'];
    const IK_TYPES = ['two_bone', 'aim', 'fabrik'];
    const BRANCH_TRIGGERS = ['marker', 'window', 'end'];

    function register() {
        if (typeof Property === 'undefined' || typeof Animation === 'undefined') {
            return {delete() {}};
        }
        return new Property(Animation, 'object', PROP_KEY);
    }

    function emptyMatch() {
        return {
            target_entities: [],
            distance: [0, 4.0],
            elevation_delta: [-1.5, 1.5],
            target_height: [0.4, 3.5],
            target_width: [0.2, 3.0],
            scale_ratio: [0.3, 3.0],
            sector: 'any',
            require_environment: [],
            forbid_environment: [],
            min_ceiling_clearance: 0,
            priority: 0,
            weight: 1.0
        };
    }

    function emptyConfig() {
        return {
            blend: {
                in: {seconds: 0, curve: 'smoothstep', root: true, bones: true, camera: true},
                out: {seconds: 0, curve: 'ease_out_quad', mode: 'post_release', root: true, bones: true, camera: true}
            },
            anchors: [],
            branches: [],
            sockets: [],
            props: [],
            match: null,
            state_machine: null,
            roleWarp: {},
            roleIk: {}
        };
    }

    function normalizeConfig(raw) {
        const base = emptyConfig();
        if (!raw || typeof raw !== 'object') return base;
        if (raw.blend && typeof raw.blend === 'object') {
            if (raw.blend.in && typeof raw.blend.in === 'object') {
                base.blend.in = {
                    seconds: nonNegNumber(raw.blend.in.seconds, 0),
                    curve: enumVal(raw.blend.in.curve, BLEND_CURVES, 'smoothstep'),
                    root: raw.blend.in.root !== false,
                    bones: raw.blend.in.bones !== false,
                    camera: raw.blend.in.camera !== false
                };
            }
            if (raw.blend.out && typeof raw.blend.out === 'object') {
                base.blend.out = {
                    seconds: nonNegNumber(raw.blend.out.seconds, 0),
                    curve: enumVal(raw.blend.out.curve, BLEND_CURVES, 'ease_out_quad'),
                    mode: enumVal(raw.blend.out.mode ?? raw.blend.out_mode, BLEND_OUT_MODES, 'post_release'),
                    root: raw.blend.out.root !== false,
                    bones: raw.blend.out.bones !== false,
                    camera: raw.blend.out.camera !== false
                };
            }
        }
        if (Array.isArray(raw.anchors)) {
            base.anchors = raw.anchors.filter(Boolean).map(normalizeAnchor).filter(Boolean);
        }
        if (Array.isArray(raw.branches)) {
            base.branches = raw.branches.filter(Boolean).map(normalizeBranch).filter(Boolean);
        }
        if (Array.isArray(raw.sockets)) {
            base.sockets = raw.sockets.filter(Boolean).map(normalizeSocket).filter(Boolean);
        }
        if (Array.isArray(raw.props)) {
            base.props = raw.props.filter(Boolean).map(normalizeProp).filter(Boolean);
        }
        if (raw.match && typeof raw.match === 'object') {
            base.match = normalizeMatch(raw.match);
        }
        if (raw.state_machine && typeof raw.state_machine === 'object') {
            base.state_machine = normalizeStateMachine(raw.state_machine);
        }
        if (raw.roleWarp && typeof raw.roleWarp === 'object') {
            for (const [role, list] of Object.entries(raw.roleWarp)) {
                if (!role || !Array.isArray(list)) continue;
                const items = list.filter(Boolean).map(normalizeWarp).filter(Boolean);
                if (items.length) base.roleWarp[role] = items;
            }
        }
        if (raw.roleIk && typeof raw.roleIk === 'object') {
            for (const [role, list] of Object.entries(raw.roleIk)) {
                if (!role || !Array.isArray(list)) continue;
                const items = list.filter(Boolean).map(normalizeIk).filter(Boolean);
                if (items.length) base.roleIk[role] = items;
            }
        }
        return base;
    }

    function normalizeAnchor(raw) {
        const id = String(raw?.id ?? '').trim();
        if (!id) return null;
        const role = String(raw.role ?? '').trim();
        const bone = String(raw.bone ?? '').trim();
        const socket = String(raw.socket ?? '').trim();
        const semantic = raw.semantic ? enumVal(raw.semantic, SEMANTIC_POINTS, '') : '';
        const fallback = raw.fallback ? enumVal(raw.fallback, SEMANTIC_POINTS, semantic || 'chest') : (semantic || 'chest');
        const offset = vec3OrZero(raw.offset);
        const position = Array.isArray(raw.position) && raw.position.length === 3 ? vec3OrZero(raw.position) : null;
        const yaw = raw.yaw !== undefined && raw.yaw !== null && raw.yaw !== '' && Number.isFinite(Number(raw.yaw))
            ? Number(raw.yaw) : null;
        return {
            id,
            role,
            bone,
            socket,
            offset,
            semantic,
            fallback,
            clearance: Boolean(raw.clearance),
            margin: nonNegNumber(raw.margin, 0.08),
            ground_snap: Boolean(raw.ground_snap),
            position,
            yaw
        };
    }

    function normalizeSocket(raw) {
        const id = String(raw?.id ?? '').trim();
        const role = String(raw?.role ?? '').trim();
        if (!id || !role) return null;
        return {
            id,
            role,
            bone: String(raw.bone ?? '').trim(),
            offset: vec3OrZero(raw.offset),
            rotation: vec3OrZero(raw.rotation)
        };
    }

    function normalizeProp(raw) {
        const id = String(raw?.id ?? '').trim();
        const asset = String(raw?.asset ?? '').trim();
        const attach_role = String(raw?.attach_role ?? '').trim();
        if (!id || !asset || !attach_role) return null;
        return {
            id,
            type: enumVal(raw.type, ['item', 'block'], 'item'),
            asset,
            attach_role,
            attach_socket: String(raw.attach_socket ?? 'right_hand').trim() || 'right_hand',
            offset: vec3OrZero(raw.offset),
            rotation: vec3OrZero(raw.rotation),
            scale: Array.isArray(raw.scale) && raw.scale.length === 3 ? raw.scale.map(n => positiveNumber(n, 1)) : [1, 1, 1]
        };
    }

    function normalizeMatch(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const normRange = r => Array.isArray(r) && r.length === 2 && Number.isFinite(Number(r[0])) && Number.isFinite(Number(r[1]))
            ? [Number(r[0]), Number(r[1])] : null;
        const normTags = arr => Array.isArray(arr) ? arr.map(s => enumVal(s, ENV_TAGS, '')).filter(Boolean) : [];
        return {
            target_entities: Array.isArray(raw.target_entities) ? raw.target_entities.map(s => String(s).trim()).filter(Boolean) : [],
            distance: normRange(raw.distance),
            elevation_delta: normRange(raw.elevation_delta),
            target_height: normRange(raw.target_height),
            target_width: normRange(raw.target_width),
            scale_ratio: normRange(raw.scale_ratio),
            sector: enumVal(raw.sector, MATCH_SECTORS, 'any'),
            require_environment: normTags(raw.require_environment),
            forbid_environment: normTags(raw.forbid_environment),
            min_ceiling_clearance: nonNegNumber(raw.min_ceiling_clearance, 0),
            priority: Number.isFinite(Number(raw.priority)) ? Math.round(Number(raw.priority)) : 0,
            weight: positiveNumber(raw.weight, 1.0)
        };
    }

    function normalizeStateMachine(raw) {
        if (!raw || typeof raw !== 'object' || !raw.states || typeof raw.states !== 'object') return null;
        const states = {};
        for (const [name, st] of Object.entries(raw.states)) {
            if (!name || !st || typeof st !== 'object') continue;
            const qtes = Array.isArray(st.qte_windows) ? st.qte_windows.filter(Boolean).map(q => ({
                id: String(q.id || '').trim() || 'qte',
                input_key: String(q.input_key || '').trim() || 'struggle',
                mode: enumVal(q.mode, FSM_QTE_MODES, 'single_press'),
                start: nonNegNumber(q.start, 0),
                end: Math.max(nonNegNumber(q.start, 0) + 0.05, nonNegNumber(q.end, 0.5)),
                target_value: positiveNumber(q.target_value, 1),
                success_state: String(q.success_state || '').trim(),
                fail_state: String(q.fail_state || '').trim(),
                crossfade_seconds: nonNegNumber(q.crossfade_seconds, 0.15),
                curve: enumVal(q.curve, BLEND_CURVES, 'smoothstep')
            })) : [];
            const transitions = Array.isArray(st.transitions) ? st.transitions.filter(Boolean).map(tr => ({
                trigger: enumVal(tr.trigger, FSM_TRIGGERS, 'on_end'),
                marker: String(tr.marker || '').trim(),
                start: nonNegNumber(tr.start, 0),
                end: nonNegNumber(tr.end, 0),
                condition: String(tr.condition || '').trim(),
                target_state: String(tr.target_state || '').trim(),
                crossfade_seconds: nonNegNumber(tr.crossfade_seconds, 0.15),
                curve: enumVal(tr.curve, BLEND_CURVES, 'smoothstep'),
                push_stack: Boolean(tr.push_stack),
                pop_stack: Boolean(tr.pop_stack)
            })) : [];
            states[name] = {
                scene: String(st.scene || '').trim(),
                playback_mode: enumVal(st.playback_mode, FSM_PLAYBACK_MODES, 'once'),
                max_loops: Math.max(0, Math.round(Number(st.max_loops) || 0)),
                max_duration: nonNegNumber(st.max_duration, 0),
                qte_windows: qtes,
                transitions
            };
        }
        const names = Object.keys(states);
        if (!names.length) return null;
        const initial_state = states[raw.initial_state] ? raw.initial_state : names[0];
        return {initial_state, states};
    }

    function normalizeWarp(raw) {
        const id = String(raw?.id ?? '').trim();
        const target = String(raw?.target ?? '').trim();
        if (!id || !target) return null;
        const start = nonNegNumber(raw.start, 0);
        const end = Math.max(start + 0.05, nonNegNumber(raw.end, start + 0.35));
        return {
            id,
            start,
            end,
            target,
            mode: enumVal(raw.mode, WARP_MODES, 'hybrid_approach'),
            axes: enumVal(raw.axes, WARP_AXES, 'xz'),
            warp_yaw: raw.warp_yaw !== false,
            arc_length_weighted: raw.arc_length_weighted !== false,
            max_distance: positiveNumber(raw.max_distance, 6.0),
            max_step: positiveNumber(raw.max_step, 1.5),
            min_scale: positiveNumber(raw.min_scale, 0.35),
            max_scale: positiveNumber(raw.max_scale, 2.5),
            collision: enumVal(raw.collision, COLLISION_POLICIES, 'slide'),
            easing: enumVal(raw.easing, BLEND_CURVES, 'smoothstep'),
            align_to_slope: Boolean(raw.align_to_slope),
            sync_points: Array.isArray(raw.sync_points) ? raw.sync_points.filter(Boolean).map(sp => ({
                time: nonNegNumber(sp.time, start),
                target: String(sp.target ?? '').trim(),
                offset: vec3OrZero(sp.offset),
                align_yaw: sp.align_yaw !== false,
                align_to_slope: Boolean(sp.align_to_slope)
            })).filter(sp => sp.target) : []
        };
    }

    function normalizeIk(raw) {
        const id = String(raw?.id ?? '').trim();
        const target = String(raw?.target ?? '').trim();
        const chain = Array.isArray(raw?.chain)
            ? raw.chain.map(b => String(b ?? '').trim()).filter(Boolean)
            : String(raw?.chain ?? '').split(',').map(b => b.trim()).filter(Boolean);
        if (!id || !target || !chain.length) return null;
        const type = enumVal(raw.type, IK_TYPES, 'two_bone');
        const weights = Array.isArray(raw.weights)
            ? raw.weights.map(Number).filter(Number.isFinite)
            : (typeof raw.weights === 'string' && raw.weights.trim()
                ? raw.weights.split(',').map(v => Number(v.trim())).filter(Number.isFinite)
                : []);
        return {
            id,
            type,
            chain,
            weights: weights.length === chain.length ? weights : [],
            target,
            effector_offset: vec3OrZero(raw.effector_offset),
            pole_hint: Array.isArray(raw.pole_hint) && raw.pole_hint.length === 3
                ? vec3OrZero(raw.pole_hint) : [0, -0.35, -1],
            weight: parseWeightSpec(raw.weight, 1.0),
            max_reach_ratio: clampNum(Number(raw.max_reach_ratio), 0.1, 1.5, 0.998),
            soft_zone_ratio: clampNum(Number(raw.soft_zone_ratio), 0.5, 1.0, 0.92),
            min_angle: clampNum(Number(raw.min_angle), 0, 179, 0),
            max_angle: clampNum(Number(raw.max_angle), 0, 179, 155),
            max_yaw: positiveNumber(raw.max_yaw, 75),
            max_pitch: positiveNumber(raw.max_pitch, 60),
            max_iterations: Math.max(1, Math.min(32, Math.round(positiveNumber(raw.max_iterations, type === 'fabrik' ? 8 : 1))))
        };
    }

    function normalizeBranch(raw) {
        const id = String(raw?.id ?? '').trim();
        const condition = String(raw?.condition ?? '').trim();
        const target = String(raw?.target ?? '').trim();
        if (!id || !condition || !target) return null;
        const trigger = enumVal(raw.trigger, BRANCH_TRIGGERS, 'window');
        const start = nonNegNumber(raw.start, 0);
        const end = Math.max(start, nonNegNumber(raw.end, start));
        return {
            id,
            trigger,
            marker: String(raw.marker ?? '').trim(),
            start,
            end,
            condition,
            target,
            blend_seconds: nonNegNumber(raw.blend_seconds, 0),
            priority: Number.isFinite(Number(raw.priority)) ? Math.round(Number(raw.priority)) : 0,
            inherit_bindings: raw.inherit_bindings !== false,
            inherit_warp_targets: raw.inherit_warp_targets !== false
        };
    }

    function get(clip) {
        if (!clip) return emptyConfig();
        return normalizeConfig(clip[PROP_KEY]);
    }

    function save(clip, config, editLabel = 'Edit AnimCue adaptive config') {
        if (!clip) throw new Error(Locale.t('err_no_animation'));
        const clean = normalizeConfig(config);
        const hasUndo = typeof Undo !== 'undefined' && typeof Undo.initEdit === 'function';
        if (hasUndo) Undo.initEdit({animations: [clip]});
        clip[PROP_KEY] = clean;
        if (typeof Project !== 'undefined' && Project) Project.saved = false;
        if (hasUndo) Undo.finishEdit(editLabel);
        if (typeof StudioPanel !== 'undefined' && StudioPanel?.refresh) StudioPanel.refresh();
        return clean;
    }

    function update(clip, mutator, editLabel) {
        const cfg = get(clip);
        mutator(cfg);
        return save(clip, cfg, editLabel);
    }

    function renameRole(oldRole, newRole) {
        if (!oldRole || !newRole || oldRole === newRole || typeof Animation === 'undefined') return;
        for (const clip of Animation.all ?? []) {
            if (!clip?.[PROP_KEY]) continue;
            const cfg = get(clip);
            let changed = false;
            for (const a of cfg.anchors) {
                if (a.role === oldRole) { a.role = newRole; changed = true; }
            }
            if (cfg.roleWarp[oldRole]) {
                cfg.roleWarp[newRole] = (cfg.roleWarp[newRole] ?? []).concat(cfg.roleWarp[oldRole]);
                delete cfg.roleWarp[oldRole];
                changed = true;
            }
            if (cfg.roleIk[oldRole]) {
                cfg.roleIk[newRole] = (cfg.roleIk[newRole] ?? []).concat(cfg.roleIk[oldRole]);
                delete cfg.roleIk[oldRole];
                changed = true;
            }
            if (changed) clip[PROP_KEY] = cfg;
        }
    }

    function removeRole(role) {
        if (!role || typeof Animation === 'undefined') return;
        for (const clip of Animation.all ?? []) {
            if (!clip?.[PROP_KEY]) continue;
            const cfg = get(clip);
            let changed = false;
            if (cfg.roleWarp[role]) { delete cfg.roleWarp[role]; changed = true; }
            if (cfg.roleIk[role]) { delete cfg.roleIk[role]; changed = true; }
            if (changed) clip[PROP_KEY] = cfg;
        }
    }

    function looksLikeMolang(str) {
        if (typeof str !== 'string') return false;
        const s = str.trim();
        if (!s) return false;
        const lower = s.toLowerCase();
        if (lower.startsWith('molang:') || lower.startsWith('q.') || lower.startsWith('query.')
            || lower.startsWith('v.') || lower.startsWith('variable.') || lower.startsWith('t.')
            || lower.startsWith('temp.') || lower.startsWith('c.') || lower.startsWith('context.')
            || lower.startsWith('math.')) {
            return true;
        }
        return /[()?*\/+=<>!&|;]/.test(s);
    }

    function parseWeightSpec(raw, fallback = 1.0) {
        if (raw === undefined || raw === null || raw === '') return fallback;
        if (typeof raw === 'number') {
            if (!Number.isFinite(raw)) throw new Error(Locale.t('err_numeric_required'));
            return round6(raw);
        }
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (!trimmed) return fallback;
            if (trimmed.startsWith('{')) {
                const parsed = JSON.parse(trimmed);
                return parseWeightSpec(parsed, fallback);
            }
            if (!trimmed.includes(':') && Number.isFinite(Number(trimmed))) {
                return round6(Number(trimmed));
            }
            if (looksLikeMolang(trimmed)) {
                return trimmed;
            }
            const out = {};
            for (const pair of trimmed.split(',')) {
                const parts = pair.split(':').map(s => s.trim());
                if (parts.length !== 2) throw new Error(Locale.t('err_weight_curve_format'));
                const t = Number(parts[0]);
                const vRaw = parts[1];
                const v = Number(vRaw);
                if (!Number.isFinite(t) || t < 0) {
                    throw new Error(Locale.t('err_weight_curve_format'));
                }
                if (Number.isFinite(v)) {
                    out[formatSec(t)] = round6(v);
                } else if (looksLikeMolang(vRaw)) {
                    out[formatSec(t)] = vRaw;
                } else {
                    throw new Error(Locale.t('err_weight_curve_format'));
                }
            }
            return Object.keys(out).length ? out : fallback;
        }
        if (typeof raw === 'object' && !Array.isArray(raw)) {
            const out = {};
            for (const [k, v] of Object.entries(raw)) {
                const t = Number(k);
                const inner = typeof v === 'object' && v !== null ? (v.post ?? v.pre) : v;
                const val = Number(inner);
                if (!Number.isFinite(t) || t < 0) {
                    throw new Error(Locale.t('err_weight_curve_format'));
                }
                if (Number.isFinite(val)) {
                    out[formatSec(t)] = round6(val);
                } else if (typeof inner === 'string' && looksLikeMolang(inner)) {
                    out[formatSec(t)] = inner.trim();
                } else {
                    throw new Error(Locale.t('err_weight_curve_format'));
                }
            }
            return Object.keys(out).length ? out : fallback;
        }
        throw new Error(Locale.t('err_weight_curve_format'));
    }

    function formatWeightSpec(weight) {
        if (typeof weight === 'number') return String(weight);
        if (typeof weight === 'string') return weight;
        if (weight && typeof weight === 'object') {
            return Object.entries(weight)
                .sort((a, b) => Number(a[0]) - Number(b[0]))
                .map(([t, v]) => `${t}:${typeof v === 'object' ? (v.post ?? v.pre ?? 1) : v}`)
                .join(', ');
        }
        return '1';
    }

    /**
     * Compiles per-clip adaptive configuration into canonical AnimCue 0.2.0 JSON blocks.
     * Validates all invariants identically to Java SceneReader.
     */
    function compileForExport(clip, roleSet) {
        const cfg = get(clip);
        let maxTime = 0;

        // 1. Blend
        let blendOut = null;
        const hasIn = cfg.blend.in.seconds > 1e-6;
        const hasOut = cfg.blend.out.seconds > 1e-6;
        if (hasIn || hasOut) {
            blendOut = {};
            if (hasIn) {
                const inObj = {seconds: round6(cfg.blend.in.seconds), curve: cfg.blend.in.curve};
                if (!cfg.blend.in.root) inObj.root = false;
                if (!cfg.blend.in.bones) inObj.bones = false;
                if (!cfg.blend.in.camera) inObj.camera = false;
                blendOut.in = inObj;
            }
            if (hasOut) {
                const outObj = {
                    seconds: round6(cfg.blend.out.seconds),
                    curve: cfg.blend.out.curve,
                    mode: cfg.blend.out.mode
                };
                if (!cfg.blend.out.root) outObj.root = false;
                if (!cfg.blend.out.bones) outObj.bones = false;
                if (!cfg.blend.out.camera) outObj.camera = false;
                blendOut.out = outObj;
            }
        }

        // 2. Anchors
        let anchorsOut = null;
        if (cfg.anchors.length) {
            anchorsOut = {};
            for (const a of cfg.anchors) {
                if (Object.hasOwn(anchorsOut, a.id)) {
                    throw new Error(Locale.t('err_duplicate_anchor', {id: a.id}));
                }
                if (!a.position && !a.role) {
                    throw new Error(Locale.t('err_anchor_needs_role_or_pos', {id: a.id}));
                }
                const obj = {};
                if (a.role) obj.role = a.role;
                if (a.bone) obj.bone = a.bone;
                if (a.socket) obj.socket = a.socket;
                if (a.offset.some(v => Math.abs(v) > 1e-6)) obj.offset = a.offset.map(round6);
                if (a.semantic) obj.semantic = a.semantic;
                if (a.fallback && (!a.semantic || a.fallback !== a.semantic)) obj.fallback = a.fallback;
                if (a.clearance) {
                    obj.clearance = true;
                    obj.margin = round6(a.margin);
                }
                if (a.ground_snap) obj.ground_snap = true;
                if (a.position) obj.position = a.position.map(round6);
                if (a.yaw !== null) obj.yaw = round6(a.yaw);
                anchorsOut[a.id] = obj;
            }
        }

        // 3. Per-role Motion Warping
        const warpByRole = new Map();
        let warpCount = 0;
        for (const [role, list] of Object.entries(cfg.roleWarp)) {
            if (roleSet && !roleSet.has(role)) continue;
            if (!list.length) continue;
            const seen = new Set();
            const outList = [];
            for (const w of list) {
                if (seen.has(w.id)) throw new Error(Locale.t('err_duplicate_warp', {role, id: w.id}));
                seen.add(w.id);
                if (w.end <= w.start) throw new Error(Locale.t('err_invalid_window', {id: w.id}));
                maxTime = Math.max(maxTime, w.end);
                const obj = {
                    id: w.id,
                    start: round6(w.start),
                    end: round6(w.end),
                    target: w.target,
                    mode: w.mode,
                    axes: w.axes,
                    warp_yaw: w.warp_yaw
                };
                if (!w.arc_length_weighted) obj.arc_length_weighted = false;
                if (Math.abs(w.max_distance - 6.0) > 1e-6) obj.max_distance = round6(w.max_distance);
                if (Math.abs(w.max_step - 1.5) > 1e-6) obj.max_step = round6(w.max_step);
                if (Math.abs(w.min_scale - 0.35) > 1e-6) obj.min_scale = round6(w.min_scale);
                if (Math.abs(w.max_scale - 2.5) > 1e-6) obj.max_scale = round6(w.max_scale);
                if (w.collision !== 'slide') obj.collision = w.collision;
                if (w.easing !== 'smoothstep') obj.easing = w.easing;
                if (w.align_to_slope) obj.align_to_slope = true;
                if (Array.isArray(w.sync_points) && w.sync_points.length) {
                    obj.sync_points = w.sync_points.map(sp => ({
                        time: round6(sp.time),
                        target: sp.target,
                        ...(sp.offset && sp.offset.some(v => Math.abs(v) > 1e-6) ? {offset: sp.offset.map(round6)} : {}),
                        ...(sp.align_yaw === false ? {align_yaw: false} : {}),
                        ...(sp.align_to_slope ? {align_to_slope: true} : {})
                    }));
                }
                outList.push(obj);
                warpCount += 1;
            }
            warpByRole.set(role, outList);
        }

        // 4. Per-role IK Constraints
        const ikByRole = new Map();
        let ikCount = 0;
        for (const [role, list] of Object.entries(cfg.roleIk)) {
            if (roleSet && !roleSet.has(role)) continue;
            if (!list.length) continue;
            const seen = new Set();
            const outList = [];
            for (const ik of list) {
                if (seen.has(ik.id)) throw new Error(Locale.t('err_duplicate_ik', {role, id: ik.id}));
                seen.add(ik.id);
                if (ik.weight && typeof ik.weight === 'object') {
                    for (const t of Object.keys(ik.weight)) {
                        const n = Number(t);
                        if (Number.isFinite(n) && n >= 0) maxTime = Math.max(maxTime, n);
                    }
                }
                const obj = {
                    id: ik.id,
                    type: ik.type,
                    chain: ik.chain.slice(),
                    target: ik.target
                };
                if (ik.weights.length === ik.chain.length) obj.weights = ik.weights.map(round6);
                if (ik.effector_offset.some(v => Math.abs(v) > 1e-6)) obj.effector_offset = ik.effector_offset.map(round6);
                if (ik.type !== 'aim') obj.pole_hint = ik.pole_hint.map(round6);
                if (ik.weight !== 1) obj.weight = ik.weight;
                if (ik.type === 'aim') {
                    if (Math.abs(ik.max_yaw - 75) > 1e-6) obj.max_yaw = round6(ik.max_yaw);
                    if (Math.abs(ik.max_pitch - 60) > 1e-6) obj.max_pitch = round6(ik.max_pitch);
                } else {
                    if (Math.abs(ik.max_reach_ratio - 0.998) > 1e-6) obj.max_reach_ratio = round6(ik.max_reach_ratio);
                    if (Math.abs(ik.soft_zone_ratio - 0.92) > 1e-6) obj.soft_zone_ratio = round6(ik.soft_zone_ratio);
                    if (Math.abs(ik.min_angle) > 1e-6) obj.min_angle = round6(ik.min_angle);
                    if (Math.abs(ik.max_angle - 155) > 1e-6) obj.max_angle = round6(ik.max_angle);
                }
                if (ik.type === 'fabrik' && ik.max_iterations !== 8) obj.max_iterations = ik.max_iterations;
                outList.push(obj);
                ikCount += 1;
            }
            ikByRole.set(role, outList);
        }

        // 5. Branches
        let branchesOut = null;
        if (cfg.branches.length) {
            const seen = new Set();
            branchesOut = [];
            for (const b of cfg.branches) {
                if (seen.has(b.id)) throw new Error(Locale.t('err_duplicate_branch', {id: b.id}));
                seen.add(b.id);
                if (b.trigger === 'marker' && !b.marker) {
                    throw new Error(Locale.t('err_branch_needs_marker', {id: b.id}));
                }
                if (b.trigger === 'window') {
                    if (b.end < b.start) throw new Error(Locale.t('err_invalid_window', {id: b.id}));
                    maxTime = Math.max(maxTime, b.end);
                }
                const obj = {
                    id: b.id,
                    trigger: b.trigger,
                    condition: b.condition,
                    target: b.target
                };
                if (b.trigger === 'marker') obj.marker = b.marker;
                if (b.trigger === 'window') {
                    obj.start = round6(b.start);
                    obj.end = round6(b.end);
                }
                if (b.blend_seconds > 1e-6) obj.blend_seconds = round6(b.blend_seconds);
                if (b.priority !== 0) obj.priority = b.priority;
                if (!b.inherit_bindings) obj.inherit_bindings = false;
                if (!b.inherit_warp_targets) obj.inherit_warp_targets = false;
                branchesOut.push(obj);
            }
        }

        // 6. Sockets, Props, Match, StateMachine (0.3.0)
        let socketsOut = null;
        if (cfg.sockets && cfg.sockets.length) {
            socketsOut = {};
            for (const s of cfg.sockets) {
                const obj = {role: s.role};
                if (s.bone) obj.bone = s.bone;
                if (s.offset.some(v => Math.abs(v) > 1e-6)) obj.offset = s.offset.map(round6);
                if (s.rotation.some(v => Math.abs(v) > 1e-6)) obj.rotation = s.rotation.map(round6);
                socketsOut[s.id] = obj;
            }
        }
        let propsOut = null;
        if (cfg.props && cfg.props.length) {
            propsOut = cfg.props.map(p => ({
                id: p.id,
                type: p.type,
                asset: p.asset,
                attach_role: p.attach_role,
                attach_socket: p.attach_socket,
                ...(p.offset.some(v => Math.abs(v) > 1e-6) ? {offset: p.offset.map(round6)} : {}),
                ...(p.rotation.some(v => Math.abs(v) > 1e-6) ? {rotation: p.rotation.map(round6)} : {}),
                ...(p.scale.some(v => Math.abs(v - 1) > 1e-6) ? {scale: p.scale.map(round6)} : {})
            }));
        }
        let matchOut = null;
        if (cfg.match) {
            matchOut = {};
            if (cfg.match.target_entities.length) matchOut.target_entities = cfg.match.target_entities.slice();
            if (cfg.match.distance) matchOut.distance = cfg.match.distance.map(round6);
            if (cfg.match.elevation_delta) matchOut.elevation_delta = cfg.match.elevation_delta.map(round6);
            if (cfg.match.target_height) matchOut.target_height = cfg.match.target_height.map(round6);
            if (cfg.match.target_width) matchOut.target_width = cfg.match.target_width.map(round6);
            if (cfg.match.scale_ratio) matchOut.scale_ratio = cfg.match.scale_ratio.map(round6);
            if (cfg.match.sector && cfg.match.sector !== 'any') matchOut.sector = cfg.match.sector;
            if (cfg.match.require_environment.length) matchOut.require_environment = cfg.match.require_environment.slice();
            if (cfg.match.forbid_environment.length) matchOut.forbid_environment = cfg.match.forbid_environment.slice();
            if (cfg.match.min_ceiling_clearance > 1e-6) matchOut.min_ceiling_clearance = round6(cfg.match.min_ceiling_clearance);
            if (cfg.match.priority !== 0) matchOut.priority = cfg.match.priority;
            if (Math.abs(cfg.match.weight - 1.0) > 1e-6) matchOut.weight = round6(cfg.match.weight);
            if (!Object.keys(matchOut).length) matchOut = null;
        }
        let stateMachineOut = cfg.state_machine ? JSON.parse(JSON.stringify(cfg.state_machine)) : null;

        return {
            blend: blendOut,
            anchors: anchorsOut,
            branches: branchesOut,
            sockets: socketsOut,
            props: propsOut,
            match: matchOut,
            state_machine: stateMachineOut,
            warpByRole,
            ikByRole,
            maxTime,
            stats: {
                hasBlend: Boolean(blendOut),
                anchorCount: anchorsOut ? Object.keys(anchorsOut).length : 0,
                warpCount,
                ikCount,
                branchCount: branchesOut ? branchesOut.length : 0,
                socketCount: socketsOut ? Object.keys(socketsOut).length : 0,
                propCount: propsOut ? propsOut.length : 0,
                hasMatch: Boolean(matchOut),
                stateCount: stateMachineOut ? Object.keys(stateMachineOut.states || {}).length : 0
            }
        };
    }

    /** Imports blend, anchors, branches, and per-participant motion_warping / ik from a scene JSON extension. */
    function importFromExtension(clip, ext) {
        if (!clip || !ext || typeof ext !== 'object') return false;
        const cfg = emptyConfig();
        let any = false;

        if (ext.blend && typeof ext.blend === 'object') {
            const normalized = normalizeConfig({blend: ext.blend});
            cfg.blend = normalized.blend;
            if (cfg.blend.in.seconds > 0 || cfg.blend.out.seconds > 0) any = true;
        }
        if (ext.anchors && typeof ext.anchors === 'object' && !Array.isArray(ext.anchors)) {
            for (const [id, raw] of Object.entries(ext.anchors)) {
                if (!raw || typeof raw !== 'object') continue;
                const a = normalizeAnchor({...raw, id});
                if (a) { cfg.anchors.push(a); any = true; }
            }
        }
        if (Array.isArray(ext.branches)) {
            for (const raw of ext.branches) {
                const b = normalizeBranch(raw);
                if (b) { cfg.branches.push(b); any = true; }
            }
        }
        if (ext.sockets && typeof ext.sockets === 'object' && !Array.isArray(ext.sockets)) {
            for (const [id, raw] of Object.entries(ext.sockets)) {
                const s = normalizeSocket({...raw, id});
                if (s) { cfg.sockets.push(s); any = true; }
            }
        }
        if (Array.isArray(ext.props)) {
            for (const raw of ext.props) {
                const p = normalizeProp(raw);
                if (p) { cfg.props.push(p); any = true; }
            }
        }
        if (ext.match && typeof ext.match === 'object') {
            cfg.match = normalizeMatch(ext.match);
            if (cfg.match) any = true;
        }
        if (ext.state_machine && typeof ext.state_machine === 'object') {
            cfg.state_machine = normalizeStateMachine(ext.state_machine);
            if (cfg.state_machine) any = true;
        }
        for (const p of ext.participants ?? []) {
            if (!p?.role) continue;
            if (Array.isArray(p.motion_warping) && p.motion_warping.length) {
                const list = p.motion_warping.map(normalizeWarp).filter(Boolean);
                if (list.length) { cfg.roleWarp[p.role] = list; any = true; }
            }
            if (Array.isArray(p.ik) && p.ik.length) {
                const list = p.ik.map(normalizeIk).filter(Boolean);
                if (list.length) { cfg.roleIk[p.role] = list; any = true; }
            }
        }

        if (any) clip[PROP_KEY] = cfg;
        return any;
    }

    /** Generates a complete Universal Grab adaptive triad (Anchors + Motion Warping + Dual-Hand & Aim IK + Blend). */
    function applyUniversalGrabPreset(clip, attackerRole, victimRole, options = {}) {
        if (!clip) throw new Error(Locale.t('err_no_animation'));
        if (!attackerRole || !victimRole || attackerRole === victimRole) {
            throw new Error(Locale.t('err_preset_distinct_roles'));
        }
        const contactTime = positiveNumber(options.contactTime, 0.35);
        const releaseTime = Math.max(contactTime + 0.1, positiveNumber(options.releaseTime, 0.9));
        const endTime = Math.max(releaseTime + 0.2, Number(clip.length) || 1.2);
        if (endTime > (Number(clip.length) || 0)) clip.length = round6(endTime);

        return update(clip, cfg => {
            cfg.blend.in = {seconds: 0.15, curve: 'smoothstep', root: true, bones: true, camera: true};
            cfg.blend.out = {seconds: 0.2, curve: 'ease_out_quad', mode: 'post_release', root: true, bones: true, camera: true};

            const upsert = (arr, item) => {
                const idx = arr.findIndex(x => x.id === item.id);
                if (idx >= 0) arr[idx] = item;
                else arr.push(item);
            };

            const standId = `${victimRole}_stand`;
            const leftGripId = `${victimRole}_left_grip`;
            const rightGripId = `${victimRole}_right_grip`;
            const headId = `${victimRole}_head`;

            upsert(cfg.anchors, normalizeAnchor({
                id: standId, role: victimRole, semantic: 'front_chest',
                clearance: true, margin: 0.12, ground_snap: true
            }));
            upsert(cfg.anchors, normalizeAnchor({
                id: leftGripId, role: victimRole, bone: 'left_arm',
                offset: [0, -2, 2], fallback: 'left_shoulder'
            }));
            upsert(cfg.anchors, normalizeAnchor({
                id: rightGripId, role: victimRole, bone: 'right_arm',
                offset: [0, -2, 2], fallback: 'right_shoulder'
            }));
            upsert(cfg.anchors, normalizeAnchor({
                id: headId, role: victimRole, bone: 'head', fallback: 'eye'
            }));

            cfg.roleWarp[attackerRole] ??= [];
            upsert(cfg.roleWarp[attackerRole], normalizeWarp({
                id: `approach_${victimRole}`, start: 0, end: contactTime, target: standId,
                mode: 'hybrid_approach', axes: 'xz', warp_yaw: true, max_distance: 5.0
            }));

            cfg.roleIk[attackerRole] ??= [];
            const rampStart = round6(Math.max(0, contactTime - 0.2));
            const fadeEnd = round6(Math.min(endTime, releaseTime + 0.2));
            upsert(cfg.roleIk[attackerRole], normalizeIk({
                id: 'aim_upper_body', type: 'aim', chain: ['torso', 'head'], weights: [0.35, 0.65],
                target: headId, max_yaw: 75, max_pitch: 60,
                weight: {'0': 0, [formatSec(round6(contactTime * 0.6))]: 1, [formatSec(releaseTime)]: 1, [formatSec(fadeEnd)]: 0}
            }));
            upsert(cfg.roleIk[attackerRole], normalizeIk({
                id: 'left_hand_grip', type: 'two_bone', chain: ['left_arm'], target: leftGripId,
                pole_hint: [0.35, -0.75, -0.55],
                weight: {[formatSec(rampStart)]: 0, [formatSec(contactTime)]: 1, [formatSec(releaseTime)]: 1, [formatSec(fadeEnd)]: 0}
            }));
            upsert(cfg.roleIk[attackerRole], normalizeIk({
                id: 'right_hand_grip', type: 'two_bone', chain: ['right_arm'], target: rightGripId,
                pole_hint: [-0.35, -0.75, -0.55],
                weight: {[formatSec(rampStart)]: 0, [formatSec(contactTime)]: 1, [formatSec(releaseTime)]: 1, [formatSec(fadeEnd)]: 0}
            }));
        }, 'Apply AnimCue Universal Grab preset');
    }

    function summary(clip) {
        const cfg = get(clip);
        let warpCount = 0;
        for (const list of Object.values(cfg.roleWarp)) warpCount += list.length;
        let ikCount = 0;
        for (const list of Object.values(cfg.roleIk)) ikCount += list.length;
        return {
            hasBlend: cfg.blend.in.seconds > 1e-6 || cfg.blend.out.seconds > 1e-6,
            blendIn: cfg.blend.in.seconds,
            blendOut: cfg.blend.out.seconds,
            blendOutMode: cfg.blend.out.mode,
            anchorCount: cfg.anchors.length,
            anchorIds: cfg.anchors.map(a => a.id),
            warpCount,
            ikCount,
            branchCount: cfg.branches.length,
            socketCount: (cfg.sockets || []).length,
            propCount: (cfg.props || []).length,
            hasMatch: Boolean(cfg.match),
            stateCount: cfg.state_machine ? Object.keys(cfg.state_machine.states || {}).length : 0,
            roleWarpCounts: Object.fromEntries(Object.entries(cfg.roleWarp).map(([k, v]) => [k, v.length])),
            roleIkCounts: Object.fromEntries(Object.entries(cfg.roleIk).map(([k, v]) => [k, v.length]))
        };
    }

    function nonNegNumber(v, fb) {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? n : fb;
    }

    function positiveNumber(v, fb) {
        const n = Number(v);
        return Number.isFinite(n) && n > 0 ? n : fb;
    }

    function clampNum(n, min, max, fb) {
        if (!Number.isFinite(n)) return fb;
        return Math.max(min, Math.min(max, n));
    }

    function enumVal(v, list, fb) {
        const s = String(v ?? '').trim().toLowerCase();
        return list.includes(s) ? s : fb;
    }

    function vec3OrZero(v) {
        if (Array.isArray(v) && v.length === 3 && v.every(x => Number.isFinite(Number(x)))) {
            return v.map(Number);
        }
        return [0, 0, 0];
    }

    function round6(n) {
        return Math.round(Number(n) * 1e6) / 1e6;
    }

    function formatSec(n) {
        const v = round6(n);
        return Number.isInteger(v) ? String(v) : String(v);
    }

    return {
        PROP_KEY,
        SEMANTIC_POINTS,
        WARP_MODES,
        WARP_AXES,
        COLLISION_POLICIES,
        BLEND_CURVES,
        BLEND_OUT_MODES,
        IK_TYPES,
        BRANCH_TRIGGERS,
        register,
        get,
        save,
        update,
        normalizeConfig,
        renameRole,
        removeRole,
        normalizeAnchor,
        normalizeSocket,
        normalizeProp,
        normalizeMatch,
        normalizeStateMachine,
        emptyMatch,
        normalizeWarp,
        normalizeIk,
        normalizeBranch,
        parseWeightSpec,
        formatWeightSpec,
        compileForExport,
        importFromExtension,
        applyUniversalGrabPreset,
        summary
    };
})();

const IkPreview = (() => {
    const EPSILON = 1e-6;
    const SEGMENT_LENGTH_BLOCKS = 6.0 / 16.0;
    const DUMMY_PRESETS = {
        player: {id: 'player', scale: 1.0, height: 1.8, width: 0.6},
        baby_zombie: {id: 'baby_zombie', scale: 0.5, height: 0.975, width: 0.3},
        iron_golem: {id: 'iron_golem', scale: 1.5, height: 2.7, width: 1.4},
        enderman: {id: 'enderman', scale: 1.6, height: 2.9, width: 0.6}
    };

    let previewEnabled = false;
    let dummyPreset = 'player';

    function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
    function scaleVec(v, s) { return [v[0] * s, v[1] * s, v[2] * s]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    function len(v) { return Math.hypot(v[0], v[1], v[2]); }
    function cross(a, b) {
        return [
            a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]
        ];
    }

    function safeNormalize(v, fallback) {
        const l = len(v);
        return l < EPSILON ? fallback.slice() : scaleVec(v, 1.0 / l);
    }

    function softClampDistance(distance, maxLength, softZoneRatio, maxReachRatio) {
        if (maxLength <= EPSILON) return 0;
        const maxReach = maxLength * Math.min(0.9995, maxReachRatio);
        const softStart = maxLength * Math.min(softZoneRatio, maxReachRatio - 0.005);
        if (distance <= softStart) return distance;
        const da = maxReach - softStart;
        if (da <= EPSILON) return Math.min(distance, maxReach);
        return softStart + da * (1.0 - Math.exp(-(distance - softStart) / da));
    }

    function perpendicularUnit(pole, unitAxis, fallback) {
        const proj = sub(pole, scaleVec(unitAxis, dot(pole, unitAxis)));
        if (len(proj) > EPSILON) return safeNormalize(proj, fallback);
        const alt = Math.abs(unitAxis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const c = cross(unitAxis, alt);
        return len(c) > EPSILON ? safeNormalize(c, fallback) : fallback.slice();
    }

    /** Exact JS mirror of Java TwoBoneIkSolver.solve for 1:1 viewport preview parity. */
    function solveTwoBone(rootPos, upperLen, lowerLen, targetPos, poleHint,
                          softZoneRatio = 0.92, maxReachRatio = 0.998,
                          minBendDeg = 0.0, maxBendDeg = 155.0) {
        const l1 = Math.max(EPSILON, upperLen);
        const l2 = Math.max(EPSILON, lowerLen);
        const maxLen = l1 + l2;
        const minLen = Math.abs(l1 - l2) + 1e-4;

        const toTarget = sub(targetPos, rootPos);
        const rawDist = len(toTarget);
        const dirToTarget = safeNormalize(toTarget, [0, -1, 0]);
        let clampedDist = softClampDistance(rawDist, maxLen, softZoneRatio, maxReachRatio);
        clampedDist = Math.max(minLen, clampedDist);

        const minBendRad = clamp(minBendDeg, 0, 179) * Math.PI / 180;
        const maxBendRad = clamp(maxBendDeg, minBendDeg, 179) * Math.PI / 180;
        const maxDistByMinBend = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(minBendRad));
        const minDistByMaxBend = Math.sqrt(Math.max(1e-8, l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(maxBendRad)));
        const dist = clamp(clampedDist, Math.max(minLen, minDistByMaxBend), Math.min(maxLen * maxReachRatio, maxDistByMinBend));

        const cosAlpha = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
        const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
        const poleAxis = perpendicularUnit(poleHint || [0, -0.35, -1], dirToTarget, [0, 0, -1]);
        const upperDir = safeNormalize(add(scaleVec(dirToTarget, cosAlpha), scaleVec(poleAxis, sinAlpha)), dirToTarget);
        const midPos = add(rootPos, scaleVec(upperDir, l1));
        const endPos = add(rootPos, scaleVec(dirToTarget, dist));
        const lowerDir = safeNormalize(sub(endPos, midPos), upperDir);
        const elbowBendRad = Math.acos(clamp(dot(upperDir, lowerDir), -1, 1));
        return {rootPos, midPos, endPos, upperDir, lowerDir, elbowBendRad, effectiveDistance: dist};
    }

    /** Exact JS mirror of Java FabrikSolver.solve. */
    function solveFabrik(initialJoints, targetPos, poleHint, maxIterations = 8,
                         softZoneRatio = 0.95, maxReachRatio = 0.998) {
        const n = initialJoints.length;
        const lengths = [];
        let totalLength = 0;
        for (let i = 0; i < n - 1; i++) {
            const seg = Math.max(EPSILON, len(sub(initialJoints[i + 1], initialJoints[i])));
            lengths.push(seg);
            totalLength += seg;
        }
        const root = initialJoints[0].slice();
        const toTarget = sub(targetPos, root);
        const rawDist = len(toTarget);
        const dirToTarget = safeNormalize(toTarget, [0, 0, 1]);
        const effectiveDist = softClampDistance(rawDist, totalLength, softZoneRatio, maxReachRatio);
        const effectiveTarget = add(root, scaleVec(dirToTarget, effectiveDist));
        const joints = initialJoints.map(j => j.slice());

        if (rawDist >= totalLength * maxReachRatio) {
            joints[0] = root;
            for (let i = 0; i < n - 1; i++) joints[i + 1] = add(joints[i], scaleVec(dirToTarget, lengths[i]));
            return {jointPositions: joints, iterationsUsed: 1, residualError: len(sub(joints[n - 1], targetPos))};
        }
        if (poleHint && len(poleHint) > 1e-3) {
            const pole = perpendicularUnit(poleHint, dirToTarget, [0, 1, 0]);
            for (let i = 1; i < n - 1; i++) {
                const frac = Math.sin(Math.PI * i / (n - 1));
                joints[i] = add(joints[i], scaleVec(pole, 0.05 * totalLength * frac));
            }
        }
        let iters = 0;
        const cap = Math.max(1, Math.min(32, maxIterations));
        let error = len(sub(joints[n - 1], effectiveTarget));
        while (iters < cap && error > 1e-4) {
            iters++;
            joints[n - 1] = effectiveTarget.slice();
            for (let i = n - 2; i >= 0; i--) {
                const d = safeNormalize(sub(joints[i], joints[i + 1]), scaleVec(dirToTarget, -1));
                joints[i] = add(joints[i + 1], scaleVec(d, lengths[i]));
            }
            joints[0] = root.slice();
            for (let i = 0; i < n - 1; i++) {
                const d = safeNormalize(sub(joints[i + 1], joints[i]), dirToTarget);
                joints[i + 1] = add(joints[i], scaleVec(d, lengths[i]));
            }
            error = len(sub(joints[n - 1], effectiveTarget));
        }
        return {jointPositions: joints, iterationsUsed: iters, residualError: len(sub(joints[n - 1], targetPos))};
    }

    /** Exact JS mirror of Java AimIkSolver.solve. */
    function solveAim(chain, rawWeights, originLocal, targetLocal, maxYawDeg = 75, maxPitchDeg = 60) {
        if (!Array.isArray(chain) || !chain.length) return [];
        const delta = sub(targetLocal, originLocal);
        const horiz = Math.hypot(delta[0], delta[2]);
        if (horiz < EPSILON && Math.abs(delta[1]) < EPSILON) return [];
        const pitch = clamp(Math.atan2(-delta[1], Math.max(EPSILON, horiz)) * 180 / Math.PI, -Math.abs(maxPitchDeg), Math.abs(maxPitchDeg));
        const yaw = clamp(Math.atan2(-delta[0], delta[2]) * 180 / Math.PI, -Math.abs(maxYawDeg), Math.abs(maxYawDeg));
        const weights = chain.map((_, i) => (Array.isArray(rawWeights) && rawWeights.length === chain.length ? Math.max(0, Number(rawWeights[i]) || 0) : 1 / chain.length));
        const sum = weights.reduce((a, b) => a + b, 0);
        const norm = sum > 1 ? weights.map(w => w / sum) : (sum <= EPSILON ? weights.map(() => 1 / chain.length) : weights);
        return chain.map((bone, i) => ({bone, rotationDeltaDeg: [pitch * norm[i], yaw * norm[i], 0]}));
    }

    function applyDummyScaleToRole(roleName, presetId) {
        const preset = DUMMY_PRESETS[presetId] || DUMMY_PRESETS.player;
        dummyPreset = preset.id;
        if (typeof Participants === 'undefined') return preset;
        const root = Participants.list().find(g => g[Participants.roleKey] === roleName);
        if (root && root.mesh) {
            root.mesh.scale.set(preset.scale, preset.scale, preset.scale);
            if (typeof Canvas !== 'undefined' && Canvas.updateView) Canvas.updateView({});
        }
        return preset;
    }

    function setEnabled(enabled) {
        previewEnabled = Boolean(enabled);
        if (typeof AdaptiveGizmos !== 'undefined' && AdaptiveGizmos.refresh) {
            AdaptiveGizmos.refresh();
        }
        return previewEnabled;
    }

    function isEnabled() { return previewEnabled; }
    function currentDummyPreset() { return dummyPreset; }

    return {
        SEGMENT_LENGTH_BLOCKS,
        DUMMY_PRESETS,
        solveTwoBone,
        solveFabrik,
        solveAim,
        applyDummyScaleToRole,
        setEnabled,
        isEnabled,
        currentDummyPreset
    };
})();

const AdaptiveGizmos = (() => {
    const GROUP_NAME = 'animcue_adaptive_gizmos';
    let rootGroup = null;
    let visible = true;
    const cleanups = [];

    function register() {
        if (typeof Blockbench === 'undefined') return {delete() {}};
        const onRefresh = () => refresh();
        ['select_animation', 'finished_edit', 'select_project', 'close_project', 'update_selection'].forEach(ev => {
            Blockbench.on(ev, onRefresh);
            cleanups.push(() => Blockbench.removeListener(ev, onRefresh));
        });
        return {
            delete() {
                while (cleanups.length) cleanups.pop()();
                disposeGroup();
            }
        };
    }

    function disposeGroup() {
        if (!rootGroup) return;
        if (rootGroup.parent) rootGroup.parent.remove(rootGroup);
        rootGroup.traverse(obj => {
            if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
            if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach(m => m && m.dispose && m.dispose());
            }
        });
        rootGroup = null;
    }

    function ensureSceneGroup() {
        if (typeof THREE === 'undefined' || typeof Canvas === 'undefined' || !Canvas.scene) return null;
        if (rootGroup && rootGroup.parent !== Canvas.scene) {
            disposeGroup();
        }
        if (!rootGroup) {
            rootGroup = new THREE.Group();
            rootGroup.name = GROUP_NAME;
            rootGroup.renderOrder = 999;
            Canvas.scene.add(rootGroup);
        }
        while (rootGroup.children.length) {
            const child = rootGroup.children.pop();
            if (child.geometry && child.geometry.dispose) child.geometry.dispose();
            if (child.material && child.material.dispose) child.material.dispose();
        }
        return rootGroup;
    }

    function resolveAnchorPositionPx(anchor) {
        if (Array.isArray(anchor.position) && anchor.position.length === 3) {
            return [anchor.position[0] * 16, anchor.position[1] * 16, anchor.position[2] * 16];
        }
        const offset = Array.isArray(anchor.offset) ? anchor.offset : [0, 0, 0];
        let base = [0, 18, 0];
        if (anchor.role && typeof Participants !== 'undefined') {
            const root = Participants.list().find(g => g[Participants.roleKey] === anchor.role);
            if (root && root.mesh) {
                base = [root.mesh.position.x, root.mesh.position.y + 18, root.mesh.position.z];
            }
        }
        return [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]];
    }

    function addMarkerSphere(group, posPx, colorHex, radius = 1.35) {
        const geo = new THREE.SphereGeometry(radius, 12, 10);
        const mat = new THREE.MeshBasicMaterial({color: colorHex, depthTest: false, transparent: true, opacity: 0.85});
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(posPx[0], posPx[1], posPx[2]);
        group.add(mesh);
        return mesh;
    }

    function addSocketAxes(group, posPx, size = 3.2) {
        const axes = new THREE.AxesHelper(size);
        axes.position.set(posPx[0], posPx[1], posPx[2]);
        group.add(axes);
    }

    function addLine(group, fromPx, toPx, colorHex) {
        const geo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(fromPx[0], fromPx[1], fromPx[2]),
            new THREE.Vector3(toPx[0], toPx[1], toPx[2])
        ]);
        const mat = new THREE.LineBasicMaterial({color: colorHex, depthTest: false});
        group.add(new THREE.Line(geo, mat));
    }

    function refresh() {
        const group = ensureSceneGroup();
        if (!group) return;
        group.visible = visible;
        if (!visible || typeof Animation === 'undefined' || !Animation.selected) return;
        const cfg = AdaptiveConfig.get(Animation.selected);
        if (!cfg) return;

        const anchorPosMap = new Map();
        for (const a of cfg.anchors) {
            const p = resolveAnchorPositionPx(a);
            anchorPosMap.set(a.id, p);
            addMarkerSphere(group, p, 0x22d3ee, 1.4); // Cyan: dynamic anchor / IK target
        }

        for (const sock of cfg.sockets || []) {
            const p = resolveAnchorPositionPx({role: sock.role, offset: sock.offset});
            addSocketAxes(group, p, 3.6); // RGB axes: 6DoF Socket
        }

        for (const [role, iks] of Object.entries(cfg.roleIk || {})) {
            for (const ik of iks) {
                const targetPx = anchorPosMap.get(ik.target);
                if (!targetPx) continue;
                const pole = Array.isArray(ik.pole_hint) ? ik.pole_hint : [0, -0.35, -1];
                const polePx = [
                    targetPx[0] + pole[0] * 10,
                    targetPx[1] + pole[1] * 10,
                    targetPx[2] + pole[2] * 10
                ];
                addMarkerSphere(group, polePx, 0xf59e0b, 1.0); // Amber: Pole vector
                addLine(group, targetPx, polePx, 0xf59e0b);
                if (IkPreview.isEnabled() && ik.type === 'two_bone') {
                    const shoulderPx = resolveAnchorPositionPx({role, offset: [0, 4, 0]});
                    const solved = IkPreview.solveTwoBone(
                        shoulderPx.map(v => v / 16),
                        IkPreview.SEGMENT_LENGTH_BLOCKS,
                        IkPreview.SEGMENT_LENGTH_BLOCKS,
                        targetPx.map(v => v / 16),
                        pole
                    );
                    const midPx = solved.midPos.map(v => v * 16);
                    const endPx = solved.endPos.map(v => v * 16);
                    addLine(group, shoulderPx, midPx, 0x34d399);
                    addLine(group, midPx, endPx, 0x34d399);
                    addMarkerSphere(group, midPx, 0x34d399, 0.9);
                }
            }
        }

        for (const [, warps] of Object.entries(cfg.roleWarp || {})) {
            for (const w of warps) {
                for (const sp of w.sync_points || []) {
                    const base = anchorPosMap.get(sp.target);
                    if (!base) continue;
                    const off = Array.isArray(sp.offset) ? sp.offset : [0, 0, 0];
                    addMarkerSphere(group, [base[0] + off[0] * 16, base[1] + off[1] * 16, base[2] + off[2] * 16], 0xe879f9, 1.2);
                }
            }
        }
    }

    function setVisible(next) {
        visible = Boolean(next);
        refresh();
        return visible;
    }

    function isVisible() { return visible; }

    return {register, refresh, setVisible, isVisible};
})();

const VanillaTemplates = (() => {
    let library;
    const providers = [
        'https://wynem.com/assets',
        'https://raw.githubusercontent.com/ewanhowell5195/wynem/main/src/assets',
        'https://cdn.jsdelivr.net/gh/ewanhowell5195/wynem/src/assets'
    ];

    async function catalog() {
        if (!library) {
            library = (async () => {
                for (const root of providers) {
                    try {
                        const response = await fetch(root + '/json/cem_template_models.json', {signal: AbortSignal.timeout(12000)});
                        if (!response.ok) continue;
                        const data = await response.json();
                        if (!data.categories || !data.models) continue;
                        const entities = data.categories.flatMap(category => category.entities ?? [])
                            .filter(entry => entry.id && !entry.type)
                            .flatMap(entry => [entry, ...(entry.variants ?? []).map(variant => ({
                                ...variant,
                                model: variant.model ?? entry.model ?? entry.id,
                                baseId: entry.id
                            }))]);
                        return {root, entities, models: data.models};
                    } catch (error) {
                        console.warn('AnimCue could not read vanilla templates from ' + root, error);
                    }
                }
                throw new Error(Locale.t('err_vanilla_offline'));
            })().catch(error => {
                library = undefined;
                throw error;
            });
        }
        return library;
    }

    async function fetchTextureDataURL(relativePath, preferredRoot) {
        const roots = [preferredRoot, ...providers.filter(r => r !== preferredRoot)].filter(Boolean);
        for (const root of roots) {
            try {
                const response = await fetch(`${root}/${relativePath}`, {signal: AbortSignal.timeout(10000)});
                if (!response.ok) continue;
                const contentType = response.headers.get('content-type') || '';
                if (contentType.startsWith('text/html')) continue;
                const blob = await response.blob();
                if (!blob || blob.size < 32) continue;
                return await blobToDataURL(blob);
            } catch (_ignore) {}
        }
        return null;
    }

    function blobToDataURL(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => reject(reader.error || new Error('Failed to read texture blob'));
            reader.readAsDataURL(blob);
        });
    }

    async function resolve(entry) {
        const source = await catalog();
        const modelKey = entry.model ?? entry.id;
        const model = source.models[modelKey];
        if (!model?.model) throw new Error(Locale.t('err_vanilla_missing', {id: entry.id}));

        const textures = [];
        if (!entry.textureless) {
            const vanillaNames = Array.isArray(entry.vanilla_textures)
                ? entry.vanilla_textures
                : [entry.vanilla_textures ?? entry.id];
            for (const [index, name] of vanillaNames.entries()) {
                const suffix = index ? `_${index}` : '';
                let dataURL = await fetchTextureDataURL(`images/minecraft/entities/${entry.id}${suffix}.png`, source.root);
                if (!dataURL && entry.baseId && entry.baseId !== entry.id) {
                    dataURL = await fetchTextureDataURL(`images/minecraft/entities/${entry.baseId}${suffix}.png`, source.root);
                }
                if (dataURL) {
                    const cleanName = String(name || entry.id);
                    textures.push({
                        name: cleanName.endsWith('.png') ? cleanName : cleanName + '.png',
                        dataURL
                    });
                }
            }
            if (!textures.length && model.texture_data) {
                const rawList = Array.isArray(model.texture_data) ? model.texture_data : [model.texture_data];
                const rawNames = Array.isArray(entry.texture) ? entry.texture : [entry.texture ?? entry.id];
                rawList.forEach((bitmap, idx) => {
                    if (typeof bitmap !== 'string' || !bitmap) return;
                    const nm = String(rawNames[idx] || `${entry.id}_${idx + 1}`);
                    textures.push({
                        name: nm.endsWith('.png') ? nm : nm + '.png',
                        dataURL: bitmap.startsWith('data:') ? bitmap : 'data:image/png;base64,' + bitmap
                    });
                });
            }
            if (!textures.length && (entry.id === 'player' || entry.baseId === 'player')) {
                const fallbackSkin = PalBridge.getDefaultTexture();
                if (fallbackSkin?.dataURL) {
                    textures.push({name: fallbackSkin.name || 'player.png', dataURL: fallbackSkin.dataURL});
                }
            }
        }
        return {geometry: JSON.parse(model.model), textures, entityId: entry.baseId ?? entry.id};
    }

    function loadTextureAndWait(info) {
        return new Promise(resolve => {
            const tex = new Texture({
                name: info.name || 'texture.png',
                keep_size: true,
                uv_width: Project.texture_width || 64,
                uv_height: Project.texture_height || 64
            });
            let done = false;
            const finish = () => {
                if (done) return;
                done = true;
                resolve(tex);
            };
            tex.load_callback = finish;
            tex.fromDataURL(info.dataURL).add(false);
            if (tex.img?.complete && tex.img.naturalWidth > 0) finish();
            setTimeout(finish, 2000);
        });
    }

    function sanitizeGroupNames() {
        const used = new Set();
        for (const group of Group.all) {
            let base = String(group.name || '').trim();
            if (!base || base === 'interactive_animation:root') base = 'submodel';
            let candidate = base;
            let suffix = 2;
            while (used.has(candidate)) candidate = `${base}_${suffix++}`;
            used.add(candidate);
            if (group.name !== candidate) group.name = candidate;
        }
    }

    async function closeScratchProjects(existingProjects, target) {
        const leaked = ModelProject.all.filter(proj => !existingProjects.has(proj) && proj !== target);
        for (const proj of leaked) {
            try {
                await proj.close(true);
            } catch (error) {
                console.warn('[AnimCue] Failed to close scratch project', error);
            }
        }
        if (target && ModelProject.all.includes(target) && Project !== target) {
            target.select();
        }
    }

    async function compile(template, target) {
        if (Project !== target) throw new Error(Locale.t('err_switch_back_project'));
        if (!Formats.optifine_entity) throw new Error(Locale.t('err_vanilla_no_format'));
        return SceneProject.withEditModeAsync(async () => {
            const existingProjects = new Set(ModelProject.all);
            try {
                newProject(Formats.optifine_entity);
                Formats.optifine_entity.codec.parse(template.geometry, '');
                if (template.entityId === 'player') attachPlayerLayers();
                sanitizeGroupNames();

                const loadedTextures = [];
                for (const info of template.textures ?? []) {
                    if (!info?.dataURL) continue;
                    loadedTextures.push(await loadTextureAndWait(info));
                }
                if (loadedTextures.length) {
                    const primary = loadedTextures[0];
                    if (loadedTextures.length === 1) primary.use_as_default = true;
                    for (const cube of Cube.all) {
                        const hasTex = Object.values(cube.faces ?? {}).some(face => Boolean(face.texture));
                        if (!hasTex) cube.applyTexture(primary, true);
                    }
                    Canvas.updateAllFaces?.();
                }
                return Codecs.project.compile({raw: true, bitmaps: true});
            } finally {
                await closeScratchProjects(existingProjects, target);
            }
        });
    }

    function attachPlayerLayers() {
        const pairs = {
            headwear: 'head',
            jacket: 'body',
            left_sleeve: 'left_arm',
            right_sleeve: 'right_arm',
            left_pants: 'left_leg',
            right_pants: 'right_leg'
        };
        const groups = new Map(Group.all.map(group => [group.name, group]));
        for (const [layer, bodyPart] of Object.entries(pairs)) {
            const parent = groups.get(bodyPart);
            if (parent) groups.get(layer)?.addTo(parent);
        }
    }

    return {catalog, resolve, compile};
})();

const InteractionCodec = (() => {
    const ROOT = 'interactive_animation:root';
    const SECTION = 'interactive_animation:interactions';
    const CHANNELS = ['position', 'rotation', 'scale', 'bend'];
    let hookedCodec = null;
    let originalCodecLoad = null;

    function buildDocument(animations, roots, options = {}) {
        if (!animations.length) throw new Error(Locale.t('err_no_animation'));
        if (Group.all.some(group => group[Participants.slotKey]?.role && !roots.includes(group))) {
            throw new Error(Locale.t('err_root_not_top_level'));
        }
        if (roots.length > 64) throw new Error(Locale.t('err_max_participants'));

        const codec = AnimationCodec.codecs.bedrock;
        const primary = Object.create(null);
        const interactions = Object.create(null);
        const roles = new Set();
        const owned = new Map();
        const cameraGroup = options.includeCamera !== false ? SceneCameraRig.find() : null;
        const cameraName = cameraGroup ? cameraGroup.name : null;
        const primaryRig = options.convertPrimaryPal ? PalBridge.detectPrimaryRig() : null;
        const palConvertedRoles = new Set();
        const moreRotationRoles = new Set();

        const rigs = roots.map(root => {
            const slot = root[Participants.slotKey];
            if (roles.has(slot.role)) throw new Error(Locale.t('err_role_duplicate', {role: slot.role}));
            roles.add(slot.role);
            const bones = new Set();
            function bind(group, original) {
                if (bones.has(original)) throw new Error(Locale.t('err_duplicate_bone', {name: original}));
                if (owned.has(group.name)) throw new Error(Locale.t('err_duplicate_display_bone', {name: group.name}));
                bones.add(original);
                owned.set(group.name, {role: slot.role, bone: original});
                for (const child of group.children ?? []) {
                    if (!(child instanceof Group)) continue;
                    if (child[Participants.slotKey]?.role) throw new Error(Locale.t('err_nested_participant_root'));
                    bind(child, child[Participants.boneKey] || child.name);
                }
            }
            bind(root, ROOT);
            return {
                root,
                slot: {role: slot.role, type: slot.type, id: slot.id},
                palRig: PalBridge.detectParticipantRig(root)
            };
        });

        let activeCameraCount = 0;
        let adaptiveTotals = {hasBlend: false, anchorCount: 0, warpCount: 0, ikCount: 0, branchCount: 0};
        for (const clip of animations) {
            if (Object.hasOwn(primary, clip.name)) throw new Error(Locale.t('err_duplicate_anim_name', {name: clip.name}));
            const animation = codec.compileAnimation(clip);
            const rawCamera = cameraName && animation.bones?.[cameraName] ? animation.bones[cameraName] : null;
            if (cameraName && animation.bones) delete animation.bones[cameraName];

            const adaptive = typeof AdaptiveConfig !== 'undefined'
                ? AdaptiveConfig.compileForExport(clip, roles)
                : {blend: null, anchors: null, branches: null, warpByRole: new Map(), ikByRole: new Map(), maxTime: 0, stats: {hasBlend: false, anchorCount: 0, warpCount: 0, ikCount: 0, branchCount: 0}};

            const byRoleRaw = new Map(rigs.map(entry => [entry.slot.role, {rootTrack: null, childBones: Object.create(null)}]));
            for (const [name, track] of Object.entries(animation.bones ?? {})) {
                const owner = owned.get(name);
                if (!owner) continue;
                const bucket = byRoleRaw.get(owner.role);
                if (owner.bone === ROOT) bucket.rootTrack = track;
                else bucket.childBones[owner.bone] = track;
                delete animation.bones[name];
            }

            if (primaryRig && animation.bones && Object.keys(animation.bones).length) {
                const rawPrimaryBones = compileRawBonesForGroups(clip, primaryGroupList(), group => group.name);
                if (Object.keys(rawPrimaryBones).length) {
                    const convertedPrimary = PalBridge.exportTracks(clip.name, rawPrimaryBones, primaryRig, {
                        length: clip.length,
                        loop: clip.loop,
                        animcueStrict: false
                    });
                    animation.bones = convertedPrimary.bones;
                    palConvertedRoles.add('primary');
                    if (convertedPrimary.needsMoreRotation) moreRotationRoles.add('primary');
                }
            }
            animation.bones ??= {};

            const partitioned = partitionClipEffects(clip, roles);
            if (partitioned.hasParticipantEffects) {
                if (Object.keys(partitioned.primary.sound_effects).length) animation.sound_effects = partitioned.primary.sound_effects;
                else delete animation.sound_effects;
                if (Object.keys(partitioned.primary.particle_effects).length) animation.particle_effects = partitioned.primary.particle_effects;
                else delete animation.particle_effects;
            } else {
                if (!animation.sound_effects && Object.keys(partitioned.primary.sound_effects).length) {
                    animation.sound_effects = partitioned.primary.sound_effects;
                }
                if (!animation.particle_effects && Object.keys(partitioned.primary.particle_effects).length) {
                    animation.particle_effects = partitioned.primary.particle_effects;
                }
            }

            const activeParticipants = [];
            let maxTime = maxPrimaryTime(animation);
            for (const entry of rigs) {
                const bucket = byRoleRaw.get(entry.slot.role);
                const outBones = Object.create(null);

                if (bucket.rootTrack) {
                    const rootValidated = numericTrack(bucket.rootTrack, {role: entry.slot.role, bone: ROOT});
                    if (Object.keys(rootValidated).length) {
                        outBones[ROOT] = rootValidated;
                        maxTime = Math.max(maxTime, maxTrackTime(rootValidated));
                    }
                }

                const hasChildren = Object.keys(bucket.childBones).length > 0;
                if (hasChildren) {
                    let processed = bucket.childBones;
                    if (entry.palRig) {
                        // Compile raw Blockbench keyframes so PAL export mirrors North/South exactly once.
                        const rawChildBones = compileRawBonesForGroups(
                            clip,
                            descendantGroups(entry.root),
                            group => group[Participants.boneKey] || group.name
                        );
                        const converted = PalBridge.exportTracks(clip.name, rawChildBones, entry.palRig, {
                            length: clip.length,
                            loop: clip.loop,
                            animcueStrict: true
                        });
                        processed = converted.bones;
                        palConvertedRoles.add(entry.slot.role);
                        if (converted.needsMoreRotation) moreRotationRoles.add(entry.slot.role);
                    }
                    for (const [boneName, rawTrack] of Object.entries(processed)) {
                        const validated = numericTrack(rawTrack, {role: entry.slot.role, bone: boneName});
                        if (Object.keys(validated).length) {
                            outBones[boneName] = validated;
                            maxTime = Math.max(maxTime, maxTrackTime(validated));
                        }
                    }
                }

                if (!Object.keys(outBones).length && options.includeStaticVisible && entry.root.visibility !== false) {
                    outBones[ROOT] = {position: {'0': [0, 0, 0]}};
                }

                const roleFx = partitioned.byRole.get(entry.slot.role);
                const roleSounds = roleFx?.sound_effects;
                const roleParticles = roleFx?.particle_effects;
                const hasRoleSounds = Boolean(roleSounds && Object.keys(roleSounds).length);
                const hasRoleParticles = Boolean(roleParticles && Object.keys(roleParticles).length);
                const roleWarp = adaptive.warpByRole.get(entry.slot.role);
                const roleIk = adaptive.ikByRole.get(entry.slot.role);
                const hasRoleWarp = Boolean(roleWarp && roleWarp.length);
                const hasRoleIk = Boolean(roleIk && roleIk.length);
                if (hasRoleSounds) maxTime = Math.max(maxTime, maxEffectTime(roleSounds));
                if (hasRoleParticles) maxTime = Math.max(maxTime, maxEffectTime(roleParticles));

                if (Object.keys(outBones).length || hasRoleSounds || hasRoleParticles || hasRoleWarp || hasRoleIk) {
                    const outParticipant = {...entry.slot};
                    if (Object.keys(outBones).length) outParticipant.bones = outBones;
                    if (hasRoleSounds) outParticipant.sound_effects = roleSounds;
                    if (hasRoleParticles) outParticipant.particle_effects = roleParticles;
                    if (hasRoleWarp) outParticipant.motion_warping = roleWarp;
                    if (hasRoleIk) outParticipant.ik = roleIk;
                    activeParticipants.push(outParticipant);
                }
            }

            maxTime = Math.max(maxTime, adaptive.maxTime);
            let cameraOut = null;
            if (rawCamera) {
                cameraOut = numericCameraTrack(rawCamera);
                if (cameraOut && Object.keys(cameraOut).length) {
                    activeCameraCount += 1;
                    maxTime = Math.max(maxTime, maxTrackTime(cameraOut));
                } else {
                    cameraOut = null;
                }
            }

            if (animation.animation_length !== undefined && maxTime > Number(animation.animation_length) + 1e-5) {
                animation.animation_length = roundNumber(maxTime);
            }
            if (activeParticipants.length) {
                formatMarkers(animation.timeline);
                const ext = {participants: activeParticipants};
                if (cameraOut) ext.camera = cameraOut;
                if (adaptive.blend) ext.blend = adaptive.blend;
                if (adaptive.anchors) ext.anchors = adaptive.anchors;
                if (adaptive.branches) ext.branches = adaptive.branches;
                if (adaptive.sockets) ext.sockets = adaptive.sockets;
                if (adaptive.props) ext.props = adaptive.props;
                if (adaptive.match) ext.match = adaptive.match;
                if (adaptive.state_machine) ext.state_machine = adaptive.state_machine;
                interactions[clip.name] = ext;
                if (adaptive.stats.hasBlend) adaptiveTotals.hasBlend = true;
                adaptiveTotals.anchorCount += adaptive.stats.anchorCount;
                adaptiveTotals.warpCount += adaptive.stats.warpCount;
                adaptiveTotals.ikCount += adaptive.stats.ikCount;
                adaptiveTotals.branchCount += adaptive.stats.branchCount;
            }
            primary[clip.name] = animation;
        }

        const document = {format_version: '1.8.0', animations: primary};
        if (Object.keys(interactions).length) document[SECTION] = interactions;
        return {
            document,
            stats: {
                clipCount: animations.length,
                interactionClipCount: Object.keys(interactions).length,
                participantCount: rigs.length,
                hasCamera: activeCameraCount > 0,
                palConvertedRoles: Array.from(palConvertedRoles),
                moreRotationRoles: Array.from(moreRotationRoles),
                ...adaptiveTotals
            }
        };
    }

    function formatMarkers(timeline) {
        const label = line => typeof line === 'string' && /^[\p{L}\p{N}_:.\/-]+;$/u.test(line)
            ? line.slice(0, -1) : line;
        for (const [time, instruction] of Object.entries(timeline ?? {})) {
            timeline[time] = Array.isArray(instruction) ? instruction.map(label) : label(instruction);
        }
    }

    function numericCameraTrack(track) {
        const output = {};
        for (const channel of ['position', 'rotation']) {
            if (track[channel] === undefined) continue;
            try {
                output[channel] = numericCurve(track[channel], channel);
            } catch (error) {
                throw new Error(Locale.t('err_camera_invalid_channel', {channel, message: error.message}));
            }
        }
        return output;
    }

    function numericTrack(track, owner) {
        if (track.relative_to) {
            throw new Error(Locale.t('err_global_rotation', {role: owner.role, bone: owner.bone}));
        }
        const output = {};
        for (const [channel, curve] of Object.entries(track)) {
            if (!CHANNELS.includes(channel)) continue;
            try {
                output[channel] = numericCurve(curve, channel);
            } catch (error) {
                throw new Error(`${owner.role} / ${owner.bone} / ${channel} · ${error.message}`);
            }
        }
        return output;
    }

    function numericCurve(value, channel) {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) return vector3(value, channel);
        if (Object.hasOwn(value, 'pre') || Object.hasOwn(value, 'post') || Object.hasOwn(value, 'vector')) {
            return numericFrame(value, channel);
        }
        const result = Object.create(null);
        for (const [time, frame] of Object.entries(value)) {
            if (!/^\d+(?:\.\d+)?$/.test(time)) throw new Error(Locale.t('err_invalid_time', {time}));
            result[time] = frame && typeof frame === 'object' && !Array.isArray(frame)
                ? numericFrame(frame, channel) : vector3(frame, channel);
        }
        return result;
    }

    function numericFrame(frame, channel) {
        const key = {};
        if (frame.pre !== undefined) key.pre = vector3(frame.pre, channel);
        if (frame.post !== undefined) key.post = vector3(frame.post, channel);
        else if (frame.vector !== undefined) key.post = vector3(frame.vector, channel);
        if (key.pre === undefined && key.post === undefined) throw new Error(Locale.t('err_empty_keyframe'));
        if (frame.lerp_mode !== undefined) {
            if (!['linear', 'catmullrom'].includes(frame.lerp_mode)) {
                throw new Error(Locale.t('err_unsupported_lerp', {mode: frame.lerp_mode}));
            }
            key.lerp_mode = frame.lerp_mode;
        }
        return key;
    }

    function vector3(values, channel) {
        if (!Array.isArray(values)) {
            const n = curveComponent(values);
            // AnimCue AnimationCurve expands scalar to (n,n,n), so bend must ALWAYS be [n, 0, 0] to avoid Y/Z pollution.
            return channel === 'bend' ? [n, 0, 0] : [n, n, n];
        }
        if (values.length !== 3) throw new Error(Locale.t('err_vector_length'));
        return values.map(curveComponent);
    }

    function curveComponent(value) {
        if (typeof value === 'number') {
            if (Number.isFinite(value)) return value === 0 ? 0 : value;
            throw new Error(Locale.t('err_numeric_required'));
        }
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (!trimmed) throw new Error(Locale.t('err_numeric_required'));
            const n = Number(trimmed);
            return Number.isFinite(n) ? (n === 0 ? 0 : n) : trimmed;
        }
        throw new Error(Locale.t('err_numeric_required'));
    }

    function negateComponent(value) {
        if (typeof value === 'number') return cleanSign(-value);
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (trimmed.startsWith('-(') && trimmed.endsWith(')')) return trimmed.slice(2, -1).trim();
            return `-(${trimmed})`;
        }
        return 0;
    }

    function optionalExprOrNumber(value) {
        if (value === undefined || value === null || value === '') return undefined;
        if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (!trimmed) return undefined;
            const n = Number(trimmed);
            return Number.isFinite(n) ? n : trimmed;
        }
        return undefined;
    }

    function optionalOffset3(value) {
        if (!Array.isArray(value) || value.length !== 3) return undefined;
        return value.map(v => optionalExprOrNumber(v) ?? 0);
    }

    function maxEffectTime(section) {
        let max = 0;
        for (const t of Object.keys(section ?? {})) {
            const n = Number(t);
            if (Number.isFinite(n) && n >= 0) max = Math.max(max, n);
        }
        return max;
    }

    function maxPrimaryTime(animation) {
        let max = 0;
        for (const bone of Object.values(animation.bones ?? {})) {
            max = Math.max(max, maxTrackTime(bone));
        }
        for (const section of [animation.timeline, animation.sound_effects, animation.particle_effects]) {
            max = Math.max(max, maxEffectTime(section));
        }
        return max;
    }

    function partitionClipEffects(clip, roleSet) {
        const effects = clip?.animators?.effects;
        const primary = {sound_effects: {}, particle_effects: {}};
        const byRole = new Map();
        const buckets = {
            primary: {sound: new Map(), particle: new Map()},
            roles: new Map()
        };
        const getRoleBucket = role => {
            if (!buckets.roles.has(role)) buckets.roles.set(role, {sound: new Map(), particle: new Map()});
            return buckets.roles.get(role);
        };
        const list = effects
            ? (Array.isArray(effects.keyframes) ? effects.keyframes : [...(effects.sound ?? []), ...(effects.particle ?? [])])
            : [];
        let hasParticipantEffects = false;
        const sorted = list
            .filter(kf => kf && (kf.channel === 'sound' || kf.channel === 'particle'))
            .slice()
            .sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0));

        for (const kf of sorted) {
            const timeKey = formatSecondsKey(kf.time);
            const rawPoints = Array.isArray(kf.data_points) && kf.data_points.length ? kf.data_points : [kf];
            for (const dp of rawPoints) {
                const effect = String(dp?.effect ?? kf?.effect ?? '').trim();
                if (!effect) continue;
                const locator = String(dp?.locator ?? kf?.locator ?? '').trim();
                const script = String(dp?.script ?? dp?.pre_effect_script ?? kf?.script ?? kf?.pre_effect_script ?? '').trim();
                const condition = String(dp?.condition ?? kf?.condition ?? '').trim();
                const entry = {effect};
                if (locator) entry.locator = locator;
                if (script) entry.pre_effect_script = script;
                if (condition) entry.condition = condition;
                if (kf.channel === 'sound') {
                    const volume = optionalExprOrNumber(dp?.volume ?? kf?.volume);
                    const pitch = optionalExprOrNumber(dp?.pitch ?? kf?.pitch);
                    if (volume !== undefined) entry.volume = volume;
                    if (pitch !== undefined) entry.pitch = pitch;
                } else if (kf.channel === 'particle') {
                    const count = optionalExprOrNumber(dp?.count ?? kf?.count);
                    const speed = optionalExprOrNumber(dp?.speed ?? kf?.speed);
                    const offset = optionalOffset3(dp?.offset ?? kf?.offset);
                    if (count !== undefined) entry.count = count;
                    if (speed !== undefined) entry.speed = speed;
                    if (offset !== undefined) entry.offset = offset;
                }
                const role = String(dp?.animcue_role ?? kf?.animcue_role ?? '').trim();
                const target = role && roleSet.has(role) ? getRoleBucket(role) : buckets.primary;
                if (target !== buckets.primary) hasParticipantEffects = true;
                const channelMap = target[kf.channel];
                if (!channelMap.has(timeKey)) channelMap.set(timeKey, []);
                channelMap.get(timeKey).push(entry);
            }
        }

        const finalize = srcMap => {
            const out = {};
            for (const [t, items] of srcMap.entries()) {
                out[t] = items.length === 1 ? items[0] : items;
            }
            return out;
        };
        primary.sound_effects = finalize(buckets.primary.sound);
        primary.particle_effects = finalize(buckets.primary.particle);
        for (const [role, roleBuckets] of buckets.roles.entries()) {
            byRole.set(role, {
                sound_effects: finalize(roleBuckets.sound),
                particle_effects: finalize(roleBuckets.particle)
            });
        }
        return {primary, byRole, hasParticipantEffects};
    }

    function maxTrackTime(track) {
        let max = 0;
        for (const curve of Object.values(track ?? {})) {
            if (!curve || typeof curve !== 'object' || Array.isArray(curve)) continue;
            if (Object.hasOwn(curve, 'pre') || Object.hasOwn(curve, 'post')) continue;
            for (const key of Object.keys(curve)) {
                const n = Number(key);
                if (Number.isFinite(n) && n >= 0) max = Math.max(max, n);
            }
        }
        return max;
    }

    function roundNumber(value) {
        return Math.round(Number(value) * 1e6) / 1e6;
    }

    function uniqueClipName(base) {
        const clean = String(base || 'animation').trim() || 'animation';
        const used = new Set((Animation.all ?? []).map(a => a.name));
        if (!used.has(clean)) return clean;
        let idx = 2;
        while (used.has(`${clean}_${idx}`)) idx += 1;
        return `${clean}_${idx}`;
    }

    function loopModeFromJson(value) {
        const raw = String(value ?? '').toLowerCase();
        if (value === true || raw === 'true' || raw === 'loop') return 'loop';
        if (raw === 'hold' || raw === 'hold_on_last_frame') return 'hold';
        return 'once';
    }

    function descendantGroups(root) {
        const list = [];
        const walk = node => {
            for (const child of node.children ?? []) {
                if (!(child instanceof Group)) continue;
                list.push(child);
                walk(child);
            }
        };
        walk(root);
        return list;
    }

    function primaryGroupList() {
        const participantSet = new Set(Participants.roots());
        const cameraGroup = SceneCameraRig.find();
        const list = [];
        const walk = nodes => {
            for (const node of nodes ?? []) {
                if (!(node instanceof Group)) continue;
                if (participantSet.has(node) || node === cameraGroup) continue;
                list.push(node);
                walk(node.children);
            }
        };
        walk(Outliner.root);
        return list;
    }

    function compileRawBonesForGroups(clip, groups, nameOf) {
        const bones = {};
        for (const group of groups) {
            const animator = clip.animators?.[group.uuid];
            if (!animator) continue;
            const boneOut = {};
            for (const channel of ['position', 'rotation', 'scale']) {
                const keyframes = Array.isArray(animator[channel]) ? animator[channel] : [];
                if (!keyframes.length) continue;
                const track = {};
                keyframes.slice().sort((a, b) => a.time - b.time).forEach(kf => {
                    const timeKey = formatSecondsKey(kf.time);
                    const points = Array.isArray(kf.data_points) && kf.data_points.length
                        ? kf.data_points
                        : [{x: kf.get?.('x') ?? 0, y: kf.get?.('y') ?? 0, z: kf.get?.('z') ?? 0}];
                    const toVec = pt => {
                        const fb = channel === 'scale' ? 1 : 0;
                        return [
                            rawAxisNum(pt?.x, fb),
                            rawAxisNum(pt?.y, fb),
                            rawAxisNum(pt?.z, fb)
                        ];
                    };
                    const post = toVec(points[points.length - 1]);
                    const hasPre = points.length > 1;
                    const hasLerp = Boolean(kf.interpolation && kf.interpolation !== 'linear');
                    const hasEasing = Boolean(kf.easing && String(kf.easing).toLowerCase() !== 'linear');
                    const palMeta = kf.pal_bend_easing && typeof kf.pal_bend_easing === 'object' ? kf.pal_bend_easing : null;
                    if (!hasPre && !hasLerp && !hasEasing && !palMeta) {
                        track[timeKey] = post;
                    } else {
                        const obj = {post};
                        if (hasPre) obj.pre = toVec(points[0]);
                        if (hasLerp) obj.lerp_mode = kf.interpolation;
                        if (hasEasing) obj.easing = kf.easing;
                        if (palMeta) Object.assign(obj, structuredClone(palMeta));
                        track[timeKey] = obj;
                    }
                });
                if (Object.keys(track).length) boneOut[channel] = track;
            }
            if (Object.keys(boneOut).length) bones[nameOf(group)] = boneOut;
        }
        return bones;
    }

    function rawAxisNum(value, fallback) {
        if (value === undefined || value === null || value === '') return fallback;
        const n = Number(value);
        return Number.isFinite(n) ? n : value;
    }

    function formatSecondsKey(seconds) {
        const n = Math.round((Number(seconds) || 0) * 1e6) / 1e6;
        return Number.isInteger(n) ? String(n) : String(n);
    }

    function applyCurveToAnimator(animator, channel, curve, options = {}) {
        if (!animator || curve === undefined || curve === null) return;
        const entries = extractCurveEntries(curve, channel, Boolean(options.fromBedrock));
        for (const entry of entries) {
            const opts = {
                time: entry.time,
                channel,
                data_points: entry.points,
                interpolation: entry.interpolation
            };
            const kf = animator.addKeyframe(opts);
            if (kf && entry.interpolation && entry.interpolation !== 'linear') {
                kf.interpolation = entry.interpolation;
            }
        }
    }

    function extractCurveEntries(curve, channel, fromBedrock = false) {
        const out = [];
        const fallback = channel === 'scale' ? 1 : 0;
        const flip = (x, y, z) => {
            if (!fromBedrock) return {x, y, z};
            if (channel === 'position') return {x: negateComponent(x), y, z};
            if (channel === 'rotation') return {x: negateComponent(x), y: negateComponent(y), z};
            return {x, y, z};
        };
        const axisVal = raw => {
            if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
            if (typeof raw === 'string') {
                const trimmed = raw.trim();
                if (!trimmed) return fallback;
                const n = Number(trimmed);
                return Number.isFinite(n) ? n : trimmed;
            }
            return fallback;
        };
        const toPoint = raw => {
            if (Array.isArray(raw)) {
                return flip(axisVal(raw[0]), axisVal(raw[1]), axisVal(raw[2]));
            }
            const v = axisVal(raw);
            return channel === 'bend' ? {x: v, y: 0, z: 0} : flip(v, v, v);
        };
        const parseFrame = (time, frame) => {
            if (frame && typeof frame === 'object' && !Array.isArray(frame)) {
                const points = [];
                if (frame.pre !== undefined) points.push(toPoint(frame.pre));
                if (frame.post !== undefined) points.push(toPoint(frame.post));
                else if (frame.vector !== undefined) points.push(toPoint(frame.vector));
                else if (!points.length) points.push(toPoint(0));
                const lerp = frame.lerp_mode === 'catmullrom' ? 'catmullrom' : 'linear';
                out.push({time, points, interpolation: lerp});
            } else {
                out.push({time, points: [toPoint(frame)], interpolation: 'linear'});
            }
        };
        if (Array.isArray(curve) || typeof curve === 'number' || typeof curve === 'string'
            || (typeof curve === 'object' && (curve.pre !== undefined || curve.post !== undefined || curve.vector !== undefined))) {
            parseFrame(0, curve);
        } else if (typeof curve === 'object') {
            Object.entries(curve)
                .map(([k, v]) => [Number(k), v])
                .filter(([t]) => Number.isFinite(t) && t >= 0)
                .sort((a, b) => a[0] - b[0])
                .forEach(([t, v]) => parseFrame(t, v));
        }
        return out;
    }

    function cleanSign(n) {
        return Math.abs(n) < 1e-9 ? 0 : n;
    }

    function applyBoneTracksToMap(clip, bones, groupLookup, options = {}) {
        let applied = 0;
        for (const [boneName, track] of Object.entries(bones ?? {})) {
            if (!track || typeof track !== 'object') continue;
            const group = groupLookup(boneName);
            if (!group) continue;
            const animator = clip.getBoneAnimator(group);
            for (const channel of ['position', 'rotation', 'scale']) {
                if (track[channel] !== undefined) applyCurveToAnimator(animator, channel, track[channel], options);
            }
            applied += 1;
        }
        return applied;
    }

    function primaryGroupMap() {
        const participantSet = new Set(Participants.roots());
        const cameraGroup = SceneCameraRig.find();
        const map = new Map();
        const walk = nodes => {
            for (const node of nodes ?? []) {
                if (!(node instanceof Group)) continue;
                if (participantSet.has(node) || node === cameraGroup) continue;
                map.set(node.name, node);
                map.set(node.name.toLowerCase(), node);
                walk(node.children);
            }
        };
        walk(Outliner.root);
        return map;
    }

    function addEffectKeyframe(clip, time, channel, points) {
        const seconds = Math.max(0, Number(time) || 0);
        const dataPoints = (Array.isArray(points) ? points : [points]).filter(Boolean);
        if (!dataPoints.length) return null;
        if (!clip.animators.effects && typeof EffectAnimator !== 'undefined') {
            clip.animators.effects = new EffectAnimator(clip);
        }
        const effects = clip.animators.effects;
        if (!effects) return null;
        effects.addToTimeline?.();
        const existing = (effects.keyframes ?? []).find(
            kf => kf.channel === channel && Math.abs((Number(kf.time) || 0) - seconds) < 1e-6
        );
        let kf;
        if (existing) {
            existing.data_points ??= [];
            for (const point of dataPoints) {
                if (typeof KeyframeDataPoint !== 'undefined') {
                    const dp = new KeyframeDataPoint(existing);
                    if (typeof dp.extend === 'function') dp.extend(point);
                    else Object.assign(dp, point);
                    existing.data_points.push(dp);
                } else {
                    existing.data_points.push(point);
                }
            }
            kf = existing;
        } else {
            kf = effects.addKeyframe({
                time: seconds,
                channel,
                data_points: dataPoints
            });
        }
        if (seconds > clip.length) clip.length = seconds;
        return kf;
    }

    function insertEventMarker(clip, time, name) {
        const clean = String(name || '').trim();
        if (!clean) throw new Error(Locale.t('err_event_empty'));
        return addEffectKeyframe(clip, time, 'timeline', {script: clean});
    }

    function soundPoint(effect, locator = '', role = '', extra = null) {
        const clean = String(effect || '').trim();
        if (!clean) return null;
        const point = {effect: clean};
        if (locator) point.locator = String(locator);
        if (role) point.animcue_role = String(role);
        if (extra && typeof extra === 'object') {
            const volume = optionalExprOrNumber(extra.volume);
            const pitch = optionalExprOrNumber(extra.pitch);
            const condition = String(extra.condition || '').trim();
            const script = String(extra.pre_effect_script || extra.script || '').trim();
            if (volume !== undefined) point.volume = volume;
            if (pitch !== undefined) point.pitch = pitch;
            if (condition) point.condition = condition;
            if (script) point.pre_effect_script = script;
        }
        return point;
    }

    function particlePoint(effect, locator = '', script = '', role = '', extra = null) {
        const clean = String(effect || '').trim();
        if (!clean) return null;
        const point = {effect: clean};
        if (locator) point.locator = String(locator);
        if (script) point.script = String(script);
        if (role) point.animcue_role = String(role);
        if (extra && typeof extra === 'object') {
            const count = optionalExprOrNumber(extra.count);
            const speed = optionalExprOrNumber(extra.speed);
            const offset = optionalOffset3(extra.offset);
            const condition = String(extra.condition || '').trim();
            if (count !== undefined) point.count = count;
            if (speed !== undefined) point.speed = speed;
            if (offset !== undefined) point.offset = offset;
            if (condition) point.condition = condition;
        }
        return point;
    }

    function collectEffectPoints(payload, toPoint) {
        const points = [];
        for (const item of Array.isArray(payload) ? payload : [payload]) {
            const point = toPoint(item);
            if (point) points.push(point);
        }
        return points;
    }

    function importEffectTracks(clip, source, role = '') {
        if (!source || typeof source !== 'object') return;
        for (const [timeKey, payload] of Object.entries(source.sound_effects ?? {})) {
            const sec = Number(timeKey);
            if (!Number.isFinite(sec) || sec < 0) continue;
            const points = collectEffectPoints(payload, item => {
                if (typeof item === 'string') return soundPoint(item, '', role);
                if (item && typeof item === 'object' && item.effect) return soundPoint(item.effect, item.locator || '', role, item);
                return null;
            });
            if (points.length) addEffectKeyframe(clip, sec, 'sound', points);
        }
        for (const [timeKey, payload] of Object.entries(source.particle_effects ?? {})) {
            const sec = Number(timeKey);
            if (!Number.isFinite(sec) || sec < 0) continue;
            const points = collectEffectPoints(payload, item => {
                if (typeof item === 'string') return particlePoint(item, '', '', role);
                if (item && typeof item === 'object' && item.effect) {
                    return particlePoint(item.effect, item.locator || '', item.pre_effect_script || item.script || '', role, item);
                }
                return null;
            });
            if (points.length) addEffectKeyframe(clip, sec, 'particle', points);
        }
    }

    function importSceneDocument(data, options = {}) {
        if (!data || typeof data !== 'object' || !data.animations || typeof data.animations !== 'object') {
            throw new Error(Locale.t('err_not_animcue_file'));
        }
        const interactions = data[SECTION] || {};
        const primaryRig = PalBridge.detectPrimaryRig();
        const primaryLookupMap = primaryGroupMap();
        const primaryLookup = name => primaryLookupMap.get(name) || primaryLookupMap.get(String(name).toLowerCase()) || null;

        let clipsCreated = 0;
        let matchedParticipantTracks = 0;
        let cameraTracksLoaded = 0;
        const unmatchedRoles = new Set();
        let firstClip = null;

        for (const [animName, rawAnim] of Object.entries(data.animations)) {
            if (!rawAnim || typeof rawAnim !== 'object') continue;
            const clip = new Animation({
                name: uniqueClipName(animName),
                length: Number(rawAnim.animation_length) || 0,
                snapping: 20,
                loop: loopModeFromJson(rawAnim.loop)
            }).add();
            if (!firstClip) firstClip = clip;

            // 1. Primary subject tracks
            let primaryBones = rawAnim.bones || {};
            const primaryFromPal = Boolean(primaryRig && Object.keys(primaryBones).length);
            if (primaryFromPal) {
                const imported = PalBridge.importTracks({animations: {[animName]: rawAnim}}, primaryRig, {fileName: options.fileName});
                primaryBones = imported.animations[animName]?.bones || primaryBones;
            }
            applyBoneTracksToMap(clip, primaryBones, primaryLookup, {fromBedrock: !primaryFromPal});

            // 2. Timeline event markers, sound effects, and particle effects
            for (const [timeKey, payload] of Object.entries(rawAnim.timeline ?? {})) {
                const sec = Number(timeKey);
                if (!Number.isFinite(sec) || sec < 0) continue;
                const lines = Array.isArray(payload) ? payload : [payload];
                for (const line of lines) {
                    if (typeof line === 'string' && line.trim()) insertEventMarker(clip, sec, line.trim());
                }
            }
            importEffectTracks(clip, rawAnim, '');

            // 3. AnimCue interaction participants & camera
            const ext = interactions[animName];
            if (ext && typeof ext === 'object') {
                for (const participant of ext.participants ?? []) {
                    const root = Participants.findByRole(participant.role);
                    if (!root) {
                        unmatchedRoles.add(participant.role);
                        continue;
                    }
                    const rawBones = participant.bones || {};
                    const rootCurve = rawBones[ROOT];
                    if (rootCurve) {
                        const rootAnimator = clip.getBoneAnimator(root);
                        for (const ch of ['position', 'rotation', 'scale']) {
                            if (rootCurve[ch] !== undefined) applyCurveToAnimator(rootAnimator, ch, rootCurve[ch], {fromBedrock: true});
                        }
                    }
                    const childBones = {};
                    for (const [bName, bTrack] of Object.entries(rawBones)) {
                        if (bName !== ROOT) childBones[bName] = bTrack;
                    }
                    let readyBones = childBones;
                    const rigInfo = PalBridge.detectParticipantRig(root);
                    const childFromPal = Boolean(rigInfo && Object.keys(childBones).length);
                    if (childFromPal) {
                        const imported = PalBridge.importTracks({
                            animations: {[animName]: {animation_length: clip.length, bones: childBones}}
                        }, rigInfo, {fileName: options.fileName});
                        readyBones = imported.animations[animName]?.bones || childBones;
                    }
                    const boneMap = Participants.boneGroupMap(root);
                    applyBoneTracksToMap(
                        clip,
                        readyBones,
                        name => boneMap.get(name) || boneMap.get(String(name).toLowerCase()) || null,
                        {fromBedrock: !childFromPal}
                    );
                    importEffectTracks(clip, participant, participant.role);
                    matchedParticipantTracks += 1;
                }

                if (ext.camera && typeof ext.camera === 'object') {
                    const cam = SceneCameraRig.find() || SceneCameraRig.add();
                    const camAnim = clip.getBoneAnimator(cam);
                    for (const ch of ['position', 'rotation']) {
                        if (ext.camera[ch] !== undefined) applyCurveToAnimator(camAnim, ch, ext.camera[ch], {fromBedrock: true});
                    }
                    cameraTracksLoaded += 1;
                }
                if (typeof AdaptiveConfig !== 'undefined') {
                    AdaptiveConfig.importFromExtension(clip, ext);
                }
            }

            if (typeof clip.calculateSnappingFromKeyframes === 'function') {
                clip.calculateSnappingFromKeyframes();
            }
            clipsCreated += 1;
        }

        if (firstClip) {
            Modes.options.animate.select();
            firstClip.select();
            showActiveTracks(firstClip);
            Animator.preview();
        }
        StudioPanel.refresh();

        const extra = cameraTracksLoaded ? ` · ${Locale.t('badge_camera')}` : '';
        Blockbench.showQuickMessage(Locale.t('msg_imported_scene', {
            clips: clipsCreated,
            matched: matchedParticipantTracks,
            extra
        }), 4200);
        if (unmatchedRoles.size) {
            Blockbench.showMessageBox({
                title: Locale.t('dialog_import_missing_title'),
                message: Locale.t('dialog_import_missing_msg', {
                    clips: clipsCreated,
                    roles: Array.from(unmatchedRoles).join(', ')
                }),
                icon: 'warning'
            });
        }
        return {clipsCreated, matchedParticipantTracks, cameraTracksLoaded, unmatchedRoles: Array.from(unmatchedRoles)};
    }

    function importActorAnimation(root, data, options = {}) {
        const slot = root[Participants.slotKey];
        const rigInfo = PalBridge.detectParticipantRig(root);
        let animationsMap;
        let profileLabel = Locale.t('rig_generic');
        const usedPalImport = Boolean(data?.emote || rigInfo);
        if (usedPalImport) {
            const converted = PalBridge.importTracks(data, rigInfo || {preset: 'player'}, {fileName: options.fileName});
            animationsMap = converted.animations;
            profileLabel = converted.profileLabel || converted.profile;
        } else if (data?.animations && typeof data.animations === 'object') {
            animationsMap = data.animations;
        } else {
            throw new Error(Locale.t('err_not_animcue_file'));
        }

        const entries = Object.entries(animationsMap);
        if (!entries.length) throw new Error(Locale.t('err_no_animation'));

        const boneMap = Participants.boneGroupMap(root);
        const lookup = name => boneMap.get(name) || boneMap.get(String(name).toLowerCase()) || null;
        const mergeCurrent = Boolean(options.mergeIntoSelected && Animation.selected && entries.length === 1);
        let firstClip = null;
        let count = 0;

        for (const [animName, animObj] of entries) {
            const clip = mergeCurrent
                ? Animation.selected
                : new Animation({
                    name: uniqueClipName(animName),
                    length: Number(animObj.animation_length) || 0,
                    snapping: 20,
                    loop: loopModeFromJson(animObj.loop)
                }).add();
            if (!firstClip) firstClip = clip;
            const len = Number(animObj.animation_length) || 0;
            if (len > clip.length) clip.length = len;
            applyBoneTracksToMap(clip, animObj.bones || {}, lookup, {fromBedrock: !usedPalImport});
            count += 1;
        }

        if (firstClip) {
            Modes.options.animate.select();
            firstClip.select();
            showActiveTracks(firstClip);
            Animator.preview();
        }
        StudioPanel.refresh();
        Blockbench.showQuickMessage(Locale.t('msg_imported_actor', {
            clips: count,
            role: slot.role,
            profile: profileLabel
        }), 3800);
        return {count, profileLabel};
    }

    function showActiveTracks(clip = Animation.selected) {
        if (!clip) return;
        for (const root of Participants.roots()) {
            const track = clip.getBoneAnimator(root);
            track.addToTimeline();
            track.expanded = true;
        }
        const cam = SceneCameraRig.find();
        if (cam) {
            const camTrack = clip.getBoneAnimator(cam);
            camTrack.addToTimeline();
        }
        for (const track of Object.values(clip.animators ?? {})) {
            if (track?.keyframes?.length) track.addToTimeline();
        }
    }

    function hookNativeImport() {
        const codec = AnimationCodec?.codecs?.bedrock;
        const methodName = codec && (typeof codec.importFile === 'function'
            ? 'importFile'
            : (typeof codec.loadFile === 'function' ? 'loadFile' : (typeof codec.load === 'function' ? 'load' : null)));
        if (!codec || !methodName || codec.animcue_studio_hook) return {delete() {}};
        hookedCodec = codec;
        originalCodecLoad = {methodName, fn: codec[methodName]};
        codec.animcue_studio_hook = function(...args) {
            const first = args[0];
            const list = Array.isArray(first) ? first : (first ? [first] : []);
            const parsed = [];
            let hasInteractions = false;
            for (const file of list) {
                const raw = file?.content !== undefined ? file.content : file;
                if (typeof raw === 'string') {
                    try {
                        const json = autoParseJSON(raw, false);
                        if (json && json[SECTION]) {
                            hasInteractions = true;
                            parsed.push({json, name: file?.name || file?.path || 'animation.json'});
                        }
                    } catch (_ignore) {}
                } else if (raw && typeof raw === 'object' && raw[SECTION]) {
                    hasInteractions = true;
                    parsed.push({json: raw, name: file?.name || file?.path || 'animation.json'});
                }
            }
            if (hasInteractions && parsed.length === list.length) {
                for (const item of parsed) {
                    try {
                        importSceneDocument(item.json, {fileName: item.name});
                    } catch (error) {
                        Blockbench.showMessageBox({title: Locale.t('plugin_title'), message: error.message, icon: 'error'});
                    }
                }
                return true;
            }
            return originalCodecLoad.fn.apply(this, args);
        };
        codec[methodName] = codec.animcue_studio_hook;
        return {
            delete() {
                if (hookedCodec && originalCodecLoad && hookedCodec[originalCodecLoad.methodName] === hookedCodec.animcue_studio_hook) {
                    hookedCodec[originalCodecLoad.methodName] = originalCodecLoad.fn;
                }
                if (hookedCodec) delete hookedCodec.animcue_studio_hook;
                hookedCodec = null;
                originalCodecLoad = null;
            }
        };
    }

    return {
        ROOT,
        SECTION,
        buildDocument,
        importSceneDocument,
        importActorAnimation,
        insertEventMarker,
        showActiveTracks,
        hookNativeImport
    };
})();

const StudioDialogs = (() => {
    const ready = () => Boolean(Project && Format?.bone_rig && Format.animation_mode);

    function guard(action) {
        return async (...args) => {
            try {
                return await action(...args);
            } catch (error) {
                console.error('[AnimCue Studio]', error);
                Blockbench.showMessageBox({
                    title: Locale.t('plugin_title'),
                    message: error?.message || String(error),
                    icon: 'error'
                });
            }
        };
    }

    function ensureProject(target) {
        if (Project !== target || !ready()) throw new Error(Locale.t('err_switch_back_project'));
    }

    function kindOptions() {
        return {
            model: Locale.t('kind_model'),
            entity: Locale.t('kind_entity'),
            block: Locale.t('kind_block'),
            item: Locale.t('kind_item')
        };
    }

    function rigModeOptions() {
        return {
            auto: Locale.t('rig_auto'),
            generic: Locale.t('rig_generic'),
            pal_player: Locale.t('rig_pal_player'),
            pal_dragoncore: Locale.t('rig_pal_dragoncore')
        };
    }

    function openParticipantDialog(title, defaults, options, onConfirm) {
        const showOffset = Boolean(options?.showOffset);
        const form = {
            role: {
                label: Locale.t('field_role'),
                description: Locale.t('field_role_desc'),
                type: 'text',
                value: defaults.role ?? ''
            },
            type: {
                label: Locale.t('field_type'),
                type: 'select',
                options: kindOptions(),
                value: defaults.type ?? 'model'
            },
            id: {
                label: Locale.t('field_id'),
                description: Locale.t('field_id_desc'),
                type: 'text',
                value: defaults.id ?? ''
            },
            rigMode: {
                label: Locale.t('field_rig_mode'),
                type: 'select',
                options: rigModeOptions(),
                value: defaults.rigMode ?? 'auto'
            }
        };
        if (showOffset) {
            form.offset = {
                label: Locale.t('field_initial_offset'),
                description: Locale.t('field_initial_offset_desc'),
                type: 'vector',
                value: defaults.offset ?? [0, 0, 0]
            };
        }
        new Dialog({
            id: 'animcue_participant',
            title,
            form,
            onConfirm: guard(onConfirm)
        }).show();
    }

    function importModelFile() {
        if (!ready()) throw new Error(Locale.t('err_no_project'));
        const target = Project;
        Blockbench.import({
            extensions: ['bbmodel', 'json'],
            type: 'Blockbench / Bedrock Geometry',
            readtype: 'text',
            multiple: false
        }, guard(files => {
            if (!files?.length) return;
            const file = files[0];
            let data;
            try {
                data = autoParseJSON(file.content, false);
            } catch (error) {
                throw new Error(Locale.t('err_invalid_json', {message: error.message}));
            }
            const defaults = Participants.guessDefaults(file.name || file.path, data);
            const isGeo = Array.isArray(data?.['minecraft:geometry']);
            if (isGeo) {
                openParticipantDialog(Locale.t('dialog_participant_add_file'), defaults, {showOffset: true}, async form => {
                    ensureProject(target);
                    askOptionalTexture(async textureInfo => {
                        ensureProject(target);
                        const group = await Participants.importBedrockGeometry(data, file.name, textureInfo, form, {
                            initialOffset: form.offset
                        });
                        group.select();
                    });
                });
                return;
            }
            openParticipantDialog(Locale.t('dialog_participant_add_file'), defaults, {showOffset: true}, form => {
                ensureProject(target);
                const group = Participants.importProject(data, file.path, form, {initialOffset: form.offset});
                group.select();
            });
        }));
    }

    function askOptionalTexture(callback) {
        new Dialog({
            id: 'animcue_geo_texture',
            title: Locale.t('dialog_geo_texture_title'),
            lines: [`<p>${Locale.t('dialog_geo_texture_msg')}</p>`],
            buttons: [Locale.t('btn_choose_texture'), Locale.t('btn_skip_texture')],
            confirmIndex: 0,
            cancelIndex: 1,
            onConfirm: guard(() => {
                Blockbench.import({
                    extensions: ['png'],
                    type: 'PNG Texture',
                    readtype: 'image',
                    multiple: false
                }, guard(async files => {
                    const texFile = files?.[0];
                    const textureInfo = texFile ? {name: texFile.name || 'texture.png', dataURL: texFile.content} : null;
                    await callback(textureInfo);
                }));
            }),
            onCancel: guard(async () => {
                await callback(null);
            })
        }).show();
    }

    function importPalPlayer(preset) {
        if (!ready()) throw new Error(Locale.t('err_no_project'));
        if (!PalBridge.isAvailable()) {
            Blockbench.showMessageBox({
                title: Locale.t('plugin_title'),
                message: Locale.t('msg_pal_plugin_required'),
                icon: 'info'
            });
            return;
        }
        const target = Project;
        const defaults = {
            role: Participants.uniqueRole('player'),
            type: 'entity',
            id: 'minecraft:player',
            rigMode: preset === 'dragoncore' ? 'pal_dragoncore' : 'pal_player',
            offset: [Participants.roots().length ? 24 : 0, 0, 0]
        };
        const title = preset === 'dragoncore'
            ? Locale.t('dialog_participant_add_dc')
            : Locale.t('dialog_participant_add_pal');
        openParticipantDialog(title, defaults, {showOffset: true}, async form => {
            ensureProject(target);
            const group = await Participants.importPalPlayer(preset, form, {initialOffset: form.offset});
            group.select();
        });
    }

    async function importVanilla() {
        if (!ready()) throw new Error(Locale.t('err_no_project'));
        const target = Project;
        if (typeof MinecraftEULA !== 'undefined' && !await MinecraftEULA.promptUser('animcue_studio')) return;
        const data = await VanillaTemplates.catalog();
        ensureProject(target);
        const entries = data.entities.filter(entry => data.models[entry.model ?? entry.id]?.model);
        const items = entries.map(entry => ({
            id: entry.id,
            label: String(entry.display ?? entry.name ?? entry.id),
            entry
        }));
        let chosen = items.find(i => i.id === 'player')?.id || items[0]?.id || '';

        const dialog = new Dialog({
            id: 'animcue_vanilla',
            title: Locale.t('dialog_vanilla_title'),
            component: {
                data() {
                    return {
                        query: '',
                        selected: chosen,
                        items
                    };
                },
                computed: {
                    filtered() {
                        const q = this.query.trim().toLowerCase();
                        if (!q) return this.items;
                        return this.items.filter(item =>
                            item.label.toLowerCase().includes(q) || item.id.toLowerCase().includes(q));
                    }
                },
                watch: {
                    selected(val) {
                        chosen = val;
                    },
                    filtered(list) {
                        if (list.length && !list.some(item => item.id === this.selected)) {
                            this.selected = list[0].id;
                        }
                    }
                },
                methods: {
                    t: (key, params) => Locale.t(key, params),
                    pick(id) {
                        this.selected = id;
                    },
                    confirmPick(id) {
                        this.selected = id;
                        chosen = id;
                        dialog.confirm();
                    }
                },
                template: `
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        <input class="dark_bordered" type="text" v-model="query" :placeholder="t('field_vanilla_search')" style="width:100%;padding:5px 8px;" />
                        <div style="max-height:260px;overflow-y:auto;border:1px solid var(--color-border);border-radius:3px;background:var(--color-back);">
                            <div v-for="item in filtered" :key="item.id"
                                 @click="pick(item.id)"
                                 @dblclick="confirmPick(item.id)"
                                 style="padding:5px 8px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;"
                                 :style="{background: item.id === selected ? 'var(--color-accent)' : 'transparent', color: item.id === selected ? 'var(--color-accent_text)' : 'var(--color-text)'}">
                                <span>{{ item.label }}</span>
                                <span style="opacity:0.7;font-size:11px;">{{ item.id }}</span>
                            </div>
                        </div>
                    </div>
                `
            },
            onConfirm: guard(async (formResult) => {
                const pickId = formResult?.entry || chosen;
                const entity = entries.find(candidate => candidate.id === pickId);
                if (!entity) throw new Error(Locale.t('err_vanilla_select'));
                const template = await VanillaTemplates.resolve(entity);
                ensureProject(target);
                const resource = 'minecraft:' + (entity.baseId ?? entity.id);
                openParticipantDialog(Locale.t('dialog_participant_add_vanilla'), {
                    role: Participants.uniqueRole(entity.id),
                    type: 'entity',
                    id: resource,
                    rigMode: 'generic'
                }, {showOffset: true}, async form => {
                    const model = await VanillaTemplates.compile(template, target);
                    ensureProject(target);
                    const group = Participants.importProject(model, '', form, {initialOffset: form.offset});
                    group.select();
                });
            })
        });
        dialog.show();
    }

    function editParticipant(root) {
        const targetRoot = root || Participants.selectedRoot();
        const target = Project;
        openParticipantDialog(Locale.t('dialog_participant_edit'), targetRoot[Participants.slotKey], {showOffset: false}, form => {
            ensureProject(target);
            Participants.edit(targetRoot, form);
        });
    }

    function setStartPosition(root) {
        const targetRoot = root || Participants.selectedRoot();
        const animation = Animation.selected || Participants.ensureDefaultAnimation();
        const target = Project;
        const track = animation.getBoneAnimator(targetRoot);
        const previous = Participants.startingKey(track);
        const position = previous ? previous.data_points[0] : {};
        new Dialog({
            id: 'animcue_start_position',
            title: Locale.t('dialog_start_pos_title'),
            form: Object.fromEntries(['x', 'y', 'z'].map(axis => [axis, {
                label: axis.toUpperCase(),
                type: 'number',
                value: Number(position[axis]) || 0,
                step: 0.25
            }])),
            onConfirm: guard(({x, y, z}) => {
                ensureProject(target);
                if (animation !== Animation.selected) throw new Error(Locale.t('err_switch_back_anim'));
                if (![x, y, z].every(Number.isFinite)) throw new Error(Locale.t('err_invalid_coords'));
                const {track} = Participants.openStartingFrame(targetRoot, animation);
                const existing = Participants.startingKey(track);
                if (existing) {
                    Undo.initEdit({keyframes: [existing]});
                    existing.data_points[0].extend({x, y, z});
                    Undo.finishEdit('Set AnimCue start position');
                    existing.select();
                } else {
                    const created = track.createKeyframe({x, y, z}, 0, 'position', true);
                    created?.select();
                }
                Animator.preview();
            })
        }).show();
    }

    function insertEventDialog() {
        if (!ready()) throw new Error(Locale.t('err_no_project'));
        const clip = Animation.selected || Participants.ensureDefaultAnimation();
        const target = Project;
        new Dialog({
            id: 'animcue_event_marker',
            title: Locale.t('dialog_event_title'),
            form: {
                name: {
                    label: Locale.t('field_event_name'),
                    description: Locale.t('field_event_desc'),
                    type: 'text',
                    value: ''
                },
                time: {
                    label: Locale.t('field_event_time'),
                    type: 'number',
                    value: Math.round((Timeline.time || 0) * 1000) / 1000,
                    min: 0,
                    step: 0.05
                }
            },
            onConfirm: guard(({name, time}) => {
                ensureProject(target);
                Modes.options.animate.select();
                clip.select();
                InteractionCodec.insertEventMarker(clip, time, name);
                Blockbench.showQuickMessage(Locale.t('msg_event_inserted', {name: name.trim(), time}), 2400);
            })
        }).show();
    }

    function importSceneFile() {
        if (!ready()) throw new Error(Locale.t('err_no_project'));
        const target = Project;
        Blockbench.import({
            extensions: ['json'],
            type: Locale.t('export_file_type'),
            readtype: 'text',
            multiple: false
        }, guard(files => {
            if (!files?.length) return;
            ensureProject(target);
            let data;
            try {
                data = autoParseJSON(files[0].content, false);
            } catch (error) {
                throw new Error(Locale.t('err_invalid_json', {message: error.message}));
            }
            InteractionCodec.importSceneDocument(data, {fileName: files[0].name || files[0].path});
        }));
    }

    function importActorAnimationFile(root) {
        const targetRoot = root || Participants.selectedRoot();
        const target = Project;
        Blockbench.import({
            extensions: ['json', 'emote'],
            type: 'PAL / Emotecraft / Bedrock Animation',
            readtype: 'text',
            multiple: false
        }, guard(files => {
            if (!files?.length) return;
            ensureProject(target);
            let data;
            try {
                data = autoParseJSON(files[0].content, false);
            } catch (error) {
                throw new Error(Locale.t('err_invalid_json', {message: error.message}));
            }
            const clipCount = data?.emote ? 1 : Object.keys(data?.animations || {}).length;
            const mergeIntoSelected = Boolean(Animation.selected && clipCount === 1);
            InteractionCodec.importActorAnimation(targetRoot, data, {
                fileName: files[0].name || files[0].path,
                mergeIntoSelected
            });
        }));
    }

    function exportDialog(defaultScope) {
        if (!ready()) throw new Error(Locale.t('err_no_project'));
        if (!Animation.all.length) throw new Error(Locale.t('err_no_animation'));
        const roots = Participants.roots();
        const hasCamera = Boolean(SceneCameraRig.find());
        const primaryPal = Boolean(PalBridge.detectPrimaryRig());
        const palRoles = roots.filter(r => Boolean(PalBridge.detectParticipantRig(r))).length + (primaryPal ? 1 : 0);
        const selectedName = Animation.selected?.name || Animation.all[0].name;
        const scopeDefault = defaultScope || (Animation.selected ? 'selected' : 'all');

        const scopeOptions = {
            selected: Locale.t('scope_selected', {name: selectedName}),
            all: Locale.t('scope_all', {count: Animation.all.length})
        };

        const form = {
            scope: {
                label: Locale.t('field_export_scope'),
                type: 'select',
                options: scopeOptions,
                value: scopeDefault
            },
            includeStaticVisible: {
                label: Locale.t('field_export_static'),
                type: 'checkbox',
                value: false
            },
            includeCamera: {
                label: Locale.t('field_export_camera'),
                type: 'checkbox',
                value: hasCamera,
                condition: () => hasCamera
            },
            convertPrimaryPal: {
                label: Locale.t('field_export_primary_pal'),
                type: 'checkbox',
                value: primaryPal,
                condition: () => primaryPal
            },
            summary: {
                label: Locale.t('field_export_summary'),
                type: 'info',
                text: Locale.t('export_summary_text', {
                    clips: scopeDefault === 'all' ? Animation.all.length : 1,
                    participants: roots.length,
                    camera: hasCamera ? Locale.t('export_yes') : Locale.t('export_no'),
                    pal: palRoles > 0 ? Locale.t('export_yes') : Locale.t('export_no')
                })
            }
        };

        new Dialog({
            id: 'animcue_export',
            title: Locale.t('dialog_export_title'),
            form,
            onConfirm: guard(result => {
                const clips = result.scope === 'all' ? Animation.all.slice() : [Animation.selected || Animation.all[0]].filter(Boolean);
                runExport(clips, {
                    includeStaticVisible: Boolean(result.includeStaticVisible),
                    includeCamera: hasCamera && result.includeCamera !== false,
                    convertPrimaryPal: primaryPal && Boolean(result.convertPrimaryPal)
                });
            })
        }).show();
    }

    function runExport(clips, options = {}) {
        const roots = Participants.roots();
        const {document, stats} = InteractionCodec.buildDocument(clips, roots, options);
        const fileName = (Project.name || 'interaction').replace(/[<>:"/\\|?*]+/g, '_') + '.animation';
        Blockbench.export({
            type: Locale.t('export_file_type'),
            extensions: ['json'],
            name: fileName,
            savetype: 'text',
            content: JSON.stringify(document, null, 2) + '\n'
        });
        Blockbench.showQuickMessage(Locale.t('msg_exported', {
            clips: stats.clipCount,
            name: fileName + '.json'
        }), 3000);
        return {document, stats};
    }

    function confirmRemoveParticipant(root) {
        const targetRoot = root || Participants.selectedRoot();
        const role = targetRoot[Participants.slotKey]?.role;
        new Dialog({
            id: 'animcue_confirm_remove',
            title: Locale.t('dialog_confirm_remove_title'),
            lines: [`<p>${Locale.t('dialog_confirm_remove_msg', {role})}</p>`],
            onConfirm: guard(() => Participants.remove(targetRoot))
        }).show();
    }

    function confirmRemoveCamera() {
        if (!SceneCameraRig.find()) return;
        new Dialog({
            id: 'animcue_confirm_remove_camera',
            title: Locale.t('panel_camera_heading'),
            lines: [`<p>${Locale.t('dialog_confirm_remove_camera')}</p>`],
            onConfirm: guard(() => SceneCameraRig.remove())
        }).show();
    }

    return {
        ready,
        guard,
        importModelFile,
        importPalPlayer,
        importVanilla,
        editParticipant,
        setStartPosition,
        insertEventDialog,
        importSceneFile,
        importActorAnimationFile,
        exportDialog,
        runExport,
        confirmRemoveParticipant,
        confirmRemoveCamera
    };
})();

const AdaptiveDialogs = (() => {
    const guard = StudioDialogs.guard;

    function requireClip() {
        if (!StudioDialogs.ready()) throw new Error(Locale.t('err_no_project'));
        return Animation.selected || Participants.ensureDefaultAnimation();
    }

    function roleOptions(includeEmpty = false) {
        const opts = includeEmpty ? {'': '—'} : {};
        for (const root of Participants.roots()) {
            const r = root[Participants.slotKey]?.role;
            if (r) opts[r] = r;
        }
        return opts;
    }

    function enumOptions(values, includeEmpty = false) {
        const opts = includeEmpty ? {'': '—'} : {};
        for (const v of values) opts[v] = v;
        return opts;
    }

    function currentSelectedBone() {
        const g = Group.first_selected;
        if (!g) return {role: '', bone: ''};
        const root = Participants.rootOf(g);
        const role = root?.[Participants.slotKey]?.role || '';
        const bone = g === root ? '' : (g[Participants.boneKey] || g.name || '');
        return {role, bone};
    }

    function openListManager({id, title, items, onAdd, onEdit, onDelete}) {
        const dialog = new Dialog({
            id,
            title,
            buttons: [Locale.t('btn_add_item'), Locale.t('btn_close')],
            confirmIndex: 1,
            cancelIndex: 1,
            component: {
                data() {
                    return {items};
                },
                methods: {
                    t: (key, params) => Locale.t(key, params),
                    editItem(idx) {
                        dialog.hide();
                        onEdit(idx);
                    },
                    deleteItem(idx) {
                        dialog.hide();
                        onDelete(idx);
                    }
                },
                template: `
                    <div style="display:flex;flex-direction:column;gap:6px;min-width:340px;">
                        <div v-if="!items.length" style="padding:14px;text-align:center;opacity:0.7;border:1px dashed var(--color-border);border-radius:4px;">
                            —
                        </div>
                        <div v-else style="max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
                            <div v-for="(item, idx) in items" :key="item.key"
                                 style="display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--color-border);border-radius:4px;background:var(--color-back);">
                                <div style="flex:1;min-width:0;">
                                    <div style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ item.title }}</div>
                                    <div style="font-size:11px;opacity:0.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ item.sub }}</div>
                                </div>
                                <button type="button" style="min-width:0;padding:2px 8px;" @click="editItem(idx)">{{ t('btn_edit_item') }}</button>
                                <button type="button" style="min-width:0;padding:2px 8px;" @click="deleteItem(idx)">{{ t('btn_delete_item') }}</button>
                            </div>
                        </div>
                    </div>
                `
            },
            onButton(index) {
                if (index === 0) {
                    dialog.hide();
                    onAdd();
                    return false;
                }
            }
        });
        dialog.show();
    }

    function editBlend(clipArg) {
        const clip = clipArg || requireClip();
        const cfg = AdaptiveConfig.get(clip);
        new Dialog({
            id: 'animcue_blend_dialog',
            title: Locale.t('dialog_blend_title'),
            form: {
                inSeconds: {label: Locale.t('field_blend_in'), type: 'number', value: cfg.blend.in.seconds, min: 0, step: 0.05},
                inCurve: {label: Locale.t('field_blend_in_curve'), type: 'select', options: enumOptions(AdaptiveConfig.BLEND_CURVES), value: cfg.blend.in.curve},
                outSeconds: {label: Locale.t('field_blend_out'), type: 'number', value: cfg.blend.out.seconds, min: 0, step: 0.05},
                outCurve: {label: Locale.t('field_blend_out_curve'), type: 'select', options: enumOptions(AdaptiveConfig.BLEND_CURVES), value: cfg.blend.out.curve},
                outMode: {label: Locale.t('field_blend_out_mode'), type: 'select', options: enumOptions(AdaptiveConfig.BLEND_OUT_MODES), value: cfg.blend.out.mode},
                blendRoot: {label: Locale.t('field_blend_root'), type: 'checkbox', value: cfg.blend.in.root},
                blendBones: {label: Locale.t('field_blend_bones'), type: 'checkbox', value: cfg.blend.in.bones},
                blendCamera: {label: Locale.t('field_blend_camera'), type: 'checkbox', value: cfg.blend.in.camera}
            },
            onConfirm: guard(res => {
                AdaptiveConfig.update(clip, next => {
                    next.blend.in = {
                        seconds: Number(res.inSeconds) || 0,
                        curve: res.inCurve,
                        root: Boolean(res.blendRoot),
                        bones: Boolean(res.blendBones),
                        camera: Boolean(res.blendCamera)
                    };
                    next.blend.out = {
                        seconds: Number(res.outSeconds) || 0,
                        curve: res.outCurve,
                        mode: res.outMode,
                        root: Boolean(res.blendRoot),
                        bones: Boolean(res.blendBones),
                        camera: Boolean(res.blendCamera)
                    };
                }, 'Edit AnimCue scene blend');
                Blockbench.showQuickMessage(Locale.t('msg_saved_adaptive'), 2200);
            })
        }).show();
    }

    function manageAnchors(clipArg) {
        const clip = clipArg || requireClip();
        const cfg = AdaptiveConfig.get(clip);
        const items = cfg.anchors.map((a, idx) => ({
            key: `${a.id}_${idx}`,
            title: a.id,
            sub: [a.role, a.bone ? `bone:${a.bone}` : '', a.semantic || a.fallback, a.clearance ? `clearance+${a.margin}` : ''].filter(Boolean).join(' · ')
        }));
        openListManager({
            id: 'animcue_anchors_mgr',
            title: Locale.t('dialog_anchors_title', {clip: clip.name}),
            items,
            onAdd: () => editAnchor(clip, -1),
            onEdit: idx => editAnchor(clip, idx),
            onDelete: idx => {
                AdaptiveConfig.update(clip, next => { next.anchors.splice(idx, 1); }, 'Delete AnimCue anchor');
                manageAnchors(clip);
            }
        });
    }

    function editAnchor(clip, index) {
        const cfg = AdaptiveConfig.get(clip);
        const sel = currentSelectedBone();
        const existing = index >= 0 ? cfg.anchors[index] : {
            id: sel.role ? `${sel.role}_${sel.bone || 'anchor'}` : `anchor_${cfg.anchors.length + 1}`,
            role: sel.role || Participants.roots()[0]?.[Participants.slotKey]?.role || '',
            bone: sel.bone || '',
            offset: [0, 0, 0],
            semantic: '',
            fallback: 'chest',
            clearance: false,
            margin: 0.12,
            ground_snap: false
        };
        new Dialog({
            id: 'animcue_anchor_edit',
            title: Locale.t('dialog_anchor_edit'),
            form: {
                id: {label: Locale.t('field_anchor_id'), type: 'text', value: existing.id},
                role: {label: Locale.t('field_anchor_role'), type: 'select', options: roleOptions(true), value: existing.role},
                bone: {label: Locale.t('field_anchor_bone'), type: 'text', value: existing.bone},
                offset: {label: Locale.t('field_anchor_offset'), type: 'vector', value: existing.offset},
                semantic: {label: Locale.t('field_anchor_semantic'), type: 'select', options: enumOptions(AdaptiveConfig.SEMANTIC_POINTS, true), value: existing.semantic},
                fallback: {label: Locale.t('field_anchor_fallback'), type: 'select', options: enumOptions(AdaptiveConfig.SEMANTIC_POINTS), value: existing.fallback || 'chest'},
                clearance: {label: Locale.t('field_anchor_clearance'), type: 'checkbox', value: existing.clearance},
                margin: {label: Locale.t('field_anchor_margin'), type: 'number', value: existing.margin, min: 0, step: 0.02},
                ground_snap: {label: Locale.t('field_anchor_ground_snap'), type: 'checkbox', value: existing.ground_snap}
            },
            onConfirm: guard(res => {
                const entry = AdaptiveConfig.normalizeAnchor({
                    id: res.id,
                    role: res.role,
                    bone: res.bone,
                    offset: res.offset,
                    semantic: res.semantic,
                    fallback: res.fallback,
                    clearance: Boolean(res.clearance),
                    margin: Number(res.margin) || 0,
                    ground_snap: Boolean(res.ground_snap)
                });
                if (!entry) throw new Error(Locale.t('err_anchor_needs_role_or_pos', {id: res.id || ''}));
                AdaptiveConfig.update(clip, next => {
                    if (index >= 0) next.anchors[index] = entry;
                    else next.anchors.push(entry);
                }, 'Edit AnimCue target anchor');
                manageAnchors(clip);
            })
        }).show();
    }

    function resolveRole(roleArg) {
        if (roleArg) return roleArg;
        const selected = Participants.rootOf(Group.first_selected ?? Outliner.selected[0]);
        if (selected?.[Participants.slotKey]?.role) return selected[Participants.slotKey].role;
        const first = Participants.roots()[0]?.[Participants.slotKey]?.role;
        if (!first) throw new Error(Locale.t('err_select_participant'));
        return first;
    }

    function manageWarp(roleArg, clipArg) {
        const clip = clipArg || requireClip();
        const role = resolveRole(roleArg);
        const list = AdaptiveConfig.get(clip).roleWarp[role] || [];
        const items = list.map((w, idx) => ({
            key: `${w.id}_${idx}`,
            title: `${w.id} (${w.start}s → ${w.end}s)`,
            sub: `${w.mode} · target:${w.target} · ${w.axes}${w.warp_yaw ? ' + yaw' : ''}`
        }));
        openListManager({
            id: 'animcue_warp_mgr',
            title: Locale.t('dialog_warp_title', {role}),
            items,
            onAdd: () => editWarp(clip, role, -1),
            onEdit: idx => editWarp(clip, role, idx),
            onDelete: idx => {
                AdaptiveConfig.update(clip, next => {
                    next.roleWarp[role]?.splice(idx, 1);
                }, 'Delete AnimCue warp window');
                manageWarp(role, clip);
            }
        });
    }

    function editWarp(clip, role, index) {
        const cfg = AdaptiveConfig.get(clip);
        const list = cfg.roleWarp[role] || [];
        const now = Math.round((typeof Timeline !== 'undefined' ? (Timeline.time || 0) : 0) * 1000) / 1000;
        const existing = index >= 0 ? list[index] : {
            id: `warp_${list.length + 1}`,
            start: now,
            end: Math.round((now + 0.35) * 1000) / 1000,
            target: cfg.anchors[0]?.id || '',
            mode: 'hybrid_approach',
            axes: 'xz',
            warp_yaw: true,
            arc_length_weighted: true,
            max_distance: 6.0,
            collision: 'slide'
        };
        new Dialog({
            id: 'animcue_warp_edit',
            title: Locale.t('dialog_warp_edit'),
            form: {
                id: {label: Locale.t('field_warp_id'), type: 'text', value: existing.id},
                start: {label: Locale.t('field_warp_start'), type: 'number', value: existing.start, min: 0, step: 0.05},
                end: {label: Locale.t('field_warp_end'), type: 'number', value: existing.end, min: 0.05, step: 0.05},
                target: {label: Locale.t('field_warp_target'), type: 'text', value: existing.target},
                mode: {label: Locale.t('field_warp_mode'), type: 'select', options: enumOptions(AdaptiveConfig.WARP_MODES), value: existing.mode},
                axes: {label: Locale.t('field_warp_axes'), type: 'select', options: enumOptions(AdaptiveConfig.WARP_AXES), value: existing.axes},
                warp_yaw: {label: Locale.t('field_warp_yaw'), type: 'checkbox', value: existing.warp_yaw},
                arc_length_weighted: {label: Locale.t('field_warp_arc'), type: 'checkbox', value: existing.arc_length_weighted},
                max_distance: {label: Locale.t('field_warp_max_dist'), type: 'number', value: existing.max_distance, min: 0.25, step: 0.5},
                collision: {label: Locale.t('field_warp_collision'), type: 'select', options: enumOptions(AdaptiveConfig.COLLISION_POLICIES), value: existing.collision}
            },
            onConfirm: guard(res => {
                if (Number(res.end) <= Number(res.start)) throw new Error(Locale.t('err_invalid_window', {id: res.id || ''}));
                const entry = AdaptiveConfig.normalizeWarp(res);
                if (!entry) throw new Error(Locale.t('err_invalid_window', {id: res.id || ''}));
                AdaptiveConfig.update(clip, next => {
                    next.roleWarp[role] ??= [];
                    if (index >= 0) next.roleWarp[role][index] = entry;
                    else next.roleWarp[role].push(entry);
                }, 'Edit AnimCue motion warping');
                manageWarp(role, clip);
            })
        }).show();
    }

    function manageIk(roleArg, clipArg) {
        const clip = clipArg || requireClip();
        const role = resolveRole(roleArg);
        const list = AdaptiveConfig.get(clip).roleIk[role] || [];
        const items = list.map((ik, idx) => ({
            key: `${ik.id}_${idx}`,
            title: `${ik.id} [${ik.type}]`,
            sub: `${ik.chain.join(' → ')} · target:${ik.target} · w:${AdaptiveConfig.formatWeightSpec(ik.weight)}`
        }));
        openListManager({
            id: 'animcue_ik_mgr',
            title: Locale.t('dialog_ik_title', {role}),
            items,
            onAdd: () => editIk(clip, role, -1),
            onEdit: idx => editIk(clip, role, idx),
            onDelete: idx => {
                AdaptiveConfig.update(clip, next => {
                    next.roleIk[role]?.splice(idx, 1);
                }, 'Delete AnimCue IK constraint');
                manageIk(role, clip);
            }
        });
    }

    function editIk(clip, role, index) {
        const cfg = AdaptiveConfig.get(clip);
        const list = cfg.roleIk[role] || [];
        const sel = currentSelectedBone();
        const existing = index >= 0 ? list[index] : {
            id: `ik_${list.length + 1}`,
            type: 'two_bone',
            chain: [sel.role === role && sel.bone ? sel.bone : 'right_arm'],
            weights: [],
            target: cfg.anchors[0]?.id || '',
            pole_hint: [0, -0.35, -1],
            weight: 1.0,
            max_yaw: 75,
            max_pitch: 60,
            max_iterations: 8
        };
        new Dialog({
            id: 'animcue_ik_edit',
            title: Locale.t('dialog_ik_edit'),
            form: {
                id: {label: Locale.t('field_ik_id'), type: 'text', value: existing.id},
                type: {label: Locale.t('field_ik_type'), type: 'select', options: enumOptions(AdaptiveConfig.IK_TYPES), value: existing.type},
                chain: {label: Locale.t('field_ik_chain'), type: 'text', value: existing.chain.join(', ')},
                weights: {label: Locale.t('field_ik_weights'), type: 'text', value: existing.weights.join(', ')},
                target: {label: Locale.t('field_ik_target'), type: 'text', value: existing.target},
                pole_hint: {label: Locale.t('field_ik_pole'), type: 'vector', value: existing.pole_hint},
                weight: {label: Locale.t('field_ik_weight'), type: 'text', value: AdaptiveConfig.formatWeightSpec(existing.weight)},
                max_yaw: {label: Locale.t('field_ik_max_yaw'), type: 'number', value: existing.max_yaw, min: 0, max: 180, step: 5},
                max_pitch: {label: Locale.t('field_ik_max_pitch'), type: 'number', value: existing.max_pitch, min: 0, max: 180, step: 5},
                max_iterations: {label: Locale.t('field_ik_iterations'), type: 'number', value: existing.max_iterations, min: 1, max: 32, step: 1}
            },
            onConfirm: guard(res => {
                const entry = AdaptiveConfig.normalizeIk({
                    ...res,
                    weight: AdaptiveConfig.parseWeightSpec(res.weight, 1.0)
                });
                if (!entry) throw new Error(Locale.t('err_invalid_window', {id: res.id || ''}));
                AdaptiveConfig.update(clip, next => {
                    next.roleIk[role] ??= [];
                    if (index >= 0) next.roleIk[role][index] = entry;
                    else next.roleIk[role].push(entry);
                }, 'Edit AnimCue IK constraint');
                manageIk(role, clip);
            })
        }).show();
    }

    function manageBranches(clipArg) {
        const clip = clipArg || requireClip();
        const list = AdaptiveConfig.get(clip).branches;
        const items = list.map((b, idx) => ({
            key: `${b.id}_${idx}`,
            title: `${b.id} (${b.trigger}${b.trigger === 'marker' ? ':' + b.marker : (b.trigger === 'window' ? ` ${b.start}–${b.end}s` : '')})`,
            sub: `if ${b.condition} → ${b.target} (fade ${b.blend_seconds}s, p=${b.priority})`
        }));
        openListManager({
            id: 'animcue_branches_mgr',
            title: Locale.t('dialog_branches_title', {clip: clip.name}),
            items,
            onAdd: () => editBranch(clip, -1),
            onEdit: idx => editBranch(clip, idx),
            onDelete: idx => {
                AdaptiveConfig.update(clip, next => { next.branches.splice(idx, 1); }, 'Delete AnimCue branch');
                manageBranches(clip);
            }
        });
    }

    function editBranch(clip, index) {
        const list = AdaptiveConfig.get(clip).branches;
        const otherClip = (Animation.all ?? []).find(a => a !== clip)?.name || '';
        const existing = index >= 0 ? list[index] : {
            id: `branch_${list.length + 1}`,
            trigger: 'marker',
            marker: '',
            start: 0,
            end: Math.min(Number(clip.length) || 1, 0.5),
            condition: '',
            target: otherClip,
            blend_seconds: 0.18,
            priority: 10
        };
        new Dialog({
            id: 'animcue_branch_edit',
            title: Locale.t('dialog_branch_edit'),
            form: {
                id: {label: Locale.t('field_branch_id'), type: 'text', value: existing.id},
                trigger: {label: Locale.t('field_branch_trigger'), type: 'select', options: enumOptions(AdaptiveConfig.BRANCH_TRIGGERS), value: existing.trigger},
                marker: {label: Locale.t('field_branch_marker'), type: 'text', value: existing.marker},
                start: {label: Locale.t('field_branch_start'), type: 'number', value: existing.start, min: 0, step: 0.05},
                end: {label: Locale.t('field_branch_end'), type: 'number', value: existing.end, min: 0, step: 0.05},
                condition: {label: Locale.t('field_branch_condition'), type: 'text', value: existing.condition},
                target: {label: Locale.t('field_branch_target'), type: 'text', value: existing.target},
                blend_seconds: {label: Locale.t('field_branch_blend'), type: 'number', value: existing.blend_seconds, min: 0, step: 0.05},
                priority: {label: Locale.t('field_branch_priority'), type: 'number', value: existing.priority, step: 1}
            },
            onConfirm: guard(res => {
                if (res.trigger === 'marker' && !String(res.marker || '').trim()) {
                    throw new Error(Locale.t('err_branch_needs_marker', {id: res.id || ''}));
                }
                const entry = AdaptiveConfig.normalizeBranch(res);
                if (!entry) throw new Error(Locale.t('err_invalid_window', {id: res.id || ''}));
                AdaptiveConfig.update(clip, next => {
                    if (index >= 0) next.branches[index] = entry;
                    else next.branches.push(entry);
                }, 'Edit AnimCue branch rule');
                manageBranches(clip);
            })
        }).show();
    }

    function universalGrabPreset(clipArg) {
        const clip = clipArg || requireClip();
        const roots = Participants.roots();
        if (roots.length < 2) throw new Error(Locale.t('err_preset_distinct_roles'));
        const roleOpts = roleOptions(false);
        const roleNames = Object.keys(roleOpts);
        new Dialog({
            id: 'animcue_preset_grab',
            title: Locale.t('dialog_preset_grab_title'),
            form: {
                attacker: {label: Locale.t('field_preset_attacker'), type: 'select', options: roleOpts, value: roleNames[0]},
                victim: {label: Locale.t('field_preset_victim'), type: 'select', options: roleOpts, value: roleNames[1]},
                contactTime: {label: Locale.t('field_preset_contact'), type: 'number', value: 0.35, min: 0.05, step: 0.05},
                releaseTime: {label: Locale.t('field_preset_release'), type: 'number', value: 0.9, min: 0.1, step: 0.05}
            },
            onConfirm: guard(res => {
                AdaptiveConfig.applyUniversalGrabPreset(clip, res.attacker, res.victim, {
                    contactTime: Number(res.contactTime),
                    releaseTime: Number(res.releaseTime)
                });
                Blockbench.showQuickMessage(Locale.t('msg_preset_grab_applied', {
                    attacker: res.attacker,
                    victim: res.victim
                }), 3200);
            })
        }).show();
    }

    return {
        editBlend,
        manageAnchors,
        manageWarp,
        manageIk,
        manageBranches,
        universalGrabPreset
    };
})();

const StateMachineEditor = (() => {
    const SYNC_PATH_STORAGE_KEY = 'animcue_studio_quick_sync_path';

    function openStateMachineDialog(clip) {
        if (!clip) {
            Blockbench.showQuickMessage(Locale.t('err_no_animation'), 2200);
            return;
        }
        const cfg = AdaptiveConfig.get(clip);
        const existing = cfg.state_machine || {
            initial_state: 'grab_start',
            states: {
                grab_start: {scene: clip.name, playback_mode: 'once', max_loops: 0, max_duration: 0, qte_windows: [], transitions: []}
            }
        };
        const stateNames = Object.keys(existing.states || {});
        const svgPreview = renderGraphSvg(existing);
        const dialog = new Dialog({
            id: 'animcue_state_machine_dialog',
            title: Locale.t('dialog_fsm_title'),
            width: 720,
            component: {
                data() {
                    return {
                        jsonText: JSON.stringify(existing, null, 2),
                        svgHtml: svgPreview,
                        errorText: '',
                        stateCount: stateNames.length
                    };
                },
                methods: {
                    updatePreview() {
                        try {
                            const parsed = JSON.parse(this.jsonText);
                            this.svgHtml = renderGraphSvg(parsed);
                            this.stateCount = Object.keys(parsed.states || {}).length;
                            this.errorText = '';
                        } catch (e) {
                            this.errorText = String(e.message || e);
                        }
                    },
                    insertQteTemplate() {
                        const tpl = {
                            initial_state: 'grab_start',
                            states: {
                                grab_start: {
                                    scene: clip.name,
                                    playback_mode: 'once',
                                    max_loops: 0,
                                    max_duration: 0,
                                    qte_windows: [],
                                    transitions: [{trigger: 'on_end', target_state: 'struggle_loop', crossfade_seconds: 0.15}]
                                },
                                struggle_loop: {
                                    scene: clip.name,
                                    playback_mode: 'looping',
                                    max_loops: 3,
                                    max_duration: 4.5,
                                    qte_windows: [{
                                        id: 'break_free',
                                        input_key: 'struggle',
                                        mode: 'mash_count',
                                        start: 0.1,
                                        end: 1.0,
                                        target_value: 5,
                                        success_state: 'escape_out',
                                        fail_state: 'finisher_end',
                                        crossfade_seconds: 0.15
                                    }],
                                    transitions: [{trigger: 'on_timeout', target_state: 'finisher_end', crossfade_seconds: 0.15}]
                                },
                                escape_out: {scene: clip.name, playback_mode: 'once', max_loops: 0, max_duration: 0, qte_windows: [], transitions: []},
                                finisher_end: {scene: clip.name, playback_mode: 'once', max_loops: 0, max_duration: 0, qte_windows: [], transitions: []}
                            }
                        };
                        this.jsonText = JSON.stringify(tpl, null, 2);
                        this.updatePreview();
                    }
                },
                template: `
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;">
                            <span>{{ stateCount }} states</span>
                            <button type="button" @click="insertQteTemplate">${Locale.t('btn_fsm_qte_template')}</button>
                        </div>
                        <div style="border:1px solid var(--color-border);border-radius:4px;background:var(--color-back);padding:6px;overflow:auto;" v-html="svgHtml"></div>
                        <textarea v-model="jsonText" @input="updatePreview" rows="12" style="width:100%;font-family:monospace;font-size:11.5px;"></textarea>
                        <div v-if="errorText" style="color:#f87171;font-size:11.5px;">{{ errorText }}</div>
                    </div>
                `
            },
            onConfirm() {
                try {
                    const parsed = JSON.parse(this.content_vue.jsonText);
                    AdaptiveConfig.update(clip, c => {
                        c.state_machine = AdaptiveConfig.normalizeStateMachine(parsed);
                    }, 'Edit AnimCue state machine');
                    Blockbench.showQuickMessage(Locale.t('msg_saved_adaptive'), 2000);
                    StudioPanel.refresh();
                } catch (e) {
                    Blockbench.showQuickMessage(String(e.message || e), 3000);
                    return false;
                }
            }
        });
        dialog.show();
    }

    function renderGraphSvg(sm) {
        if (!sm || !sm.states || typeof sm.states !== 'object') {
            return '<svg width="660" height="80"><text x="16" y="42" fill="#9ca3af" font-size="12">No states</text></svg>';
        }
        const names = Object.keys(sm.states);
        const cols = Math.max(1, Math.min(4, names.length));
        const nodeW = 140;
        const nodeH = 44;
        const gapX = 28;
        const gapY = 48;
        const pos = {};
        names.forEach((n, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            pos[n] = {x: 16 + col * (nodeW + gapX), y: 20 + row * (nodeH + gapY)};
        });
        const rows = Math.max(1, Math.ceil(names.length / cols));
        const width = Math.max(660, 32 + cols * (nodeW + gapX));
        const height = Math.max(120, 44 + rows * (nodeH + gapY));
        const edges = [];
        for (const [from, st] of Object.entries(sm.states)) {
            for (const tr of st.transitions || []) {
                if (tr.target_state && pos[tr.target_state]) {
                    edges.push({from, to: tr.target_state, color: '#60a5fa', label: tr.trigger || ''});
                }
            }
            for (const q of st.qte_windows || []) {
                if (q.success_state && pos[q.success_state]) {
                    edges.push({from, to: q.success_state, color: '#34d399', label: 'QTE OK'});
                }
                if (q.fail_state && pos[q.fail_state]) {
                    edges.push({from, to: q.fail_state, color: '#f87171', label: 'QTE FAIL'});
                }
            }
        }
        let svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">`;
        for (const e of edges) {
            const a = pos[e.from];
            const b = pos[e.to];
            const x1 = a.x + nodeW / 2;
            const y1 = a.y + nodeH / 2;
            const x2 = b.x + nodeW / 2;
            const y2 = b.y + nodeH / 2;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2 - 14;
            svg += `<path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" stroke="${e.color}" stroke-width="1.6" fill="none" opacity="0.85"/>`;
        }
        for (const name of names) {
            const st = sm.states[name] || {};
            const p = pos[name];
            const isInit = sm.initial_state === name;
            const isLoop = st.playback_mode === 'looping';
            const stroke = isInit ? '#22d3ee' : (isLoop ? '#f59e0b' : '#64748b');
            const badge = isLoop ? ' [LOOP]' : '';
            const safeName = String(name).replace(/[<>&"]/g, '');
            svg += `<rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="6" fill="#1e293b" stroke="${stroke}" stroke-width="2"/>`;
            svg += `<text x="${p.x + 8}" y="${p.y + 19}" fill="#f8fafc" font-size="11.5" font-weight="600">${safeName}${badge}</text>`;
            svg += `<text x="${p.x + 8}" y="${p.y + 34}" fill="#94a3b8" font-size="10">QTE:${(st.qte_windows || []).length} · TR:${(st.transitions || []).length}</text>`;
        }
        svg += '</svg>';
        return svg;
    }

    function openMatcherDialog(clip) {
        if (!clip) return;
        const cfg = AdaptiveConfig.get(clip);
        const m = cfg.match || AdaptiveConfig.emptyMatch();
        new Dialog({
            id: 'animcue_matcher_dialog',
            title: Locale.t('dialog_matcher_title'),
            form: {
                enabled: {label: Locale.t('field_match_enabled'), type: 'checkbox', value: Boolean(cfg.match)},
                sector: {label: Locale.t('field_match_sector'), type: 'select', value: m.sector || 'any', options: {
                    any: 'ANY', front: 'FRONT', back: 'BACK', left: 'LEFT', right: 'RIGHT'
                }},
                min_dist: {label: Locale.t('field_match_min_dist'), type: 'number', value: m.distance ? m.distance[0] : 0, min: 0, step: 0.1},
                max_dist: {label: Locale.t('field_match_max_dist'), type: 'number', value: m.distance ? m.distance[1] : 4, min: 0, step: 0.1},
                min_height: {label: Locale.t('field_match_min_height'), type: 'number', value: m.target_height ? m.target_height[0] : 0.4, min: 0, step: 0.1},
                max_height: {label: Locale.t('field_match_max_height'), type: 'number', value: m.target_height ? m.target_height[1] : 3.5, min: 0, step: 0.1},
                require_env: {label: Locale.t('field_match_req_env'), type: 'text', value: (m.require_environment || []).join(', ')},
                priority: {label: Locale.t('field_branch_priority'), type: 'number', value: m.priority || 0, step: 1}
            },
            onConfirm(form) {
                AdaptiveConfig.update(clip, c => {
                    if (!form.enabled) {
                        c.match = null;
                    } else {
                        c.match = AdaptiveConfig.normalizeMatch({
                            sector: form.sector,
                            distance: [Number(form.min_dist), Number(form.max_dist)],
                            target_height: [Number(form.min_height), Number(form.max_height)],
                            require_environment: String(form.require_env || '').split(',').map(s => s.trim()).filter(Boolean),
                            priority: Number(form.priority) || 0,
                            weight: 1.0
                        });
                    }
                }, 'Edit AnimCue dynamic matcher');
                Blockbench.showQuickMessage(Locale.t('msg_saved_adaptive'), 2000);
                StudioPanel.refresh();
            }
        }).show();
    }

    function openSocketsDialog(clip) {
        if (!clip) return;
        const cfg = AdaptiveConfig.get(clip);
        new Dialog({
            id: 'animcue_sockets_dialog',
            title: Locale.t('dialog_sockets_title'),
            form: {
                sockets_json: {
                    label: Locale.t('field_sockets_json'),
                    type: 'textarea',
                    value: JSON.stringify(cfg.sockets || [], null, 2)
                }
            },
            onConfirm(form) {
                try {
                    const arr = JSON.parse(form.sockets_json || '[]');
                    if (!Array.isArray(arr)) throw new Error('Expected JSON array');
                    AdaptiveConfig.update(clip, c => {
                        c.sockets = arr.map(AdaptiveConfig.normalizeSocket).filter(Boolean);
                    }, 'Edit AnimCue sockets');
                    AdaptiveGizmos.refresh();
                    StudioPanel.refresh();
                } catch (e) {
                    Blockbench.showQuickMessage(String(e.message || e), 3000);
                    return false;
                }
            }
        }).show();
    }

    function quickSyncExport(clip) {
        if (typeof InteractionCodec === 'undefined') return;
        let savedPath = '';
        try { savedPath = localStorage.getItem(SYNC_PATH_STORAGE_KEY) || ''; } catch (_ignore) {}
        if (!savedPath && typeof Blockbench !== 'undefined' && Blockbench.isWeb) {
            InteractionCodec.exportDialog();
            return;
        }
        new Dialog({
            id: 'animcue_quick_sync_dialog',
            title: Locale.t('dialog_quick_sync_title'),
            form: {
                target_path: {label: Locale.t('field_quick_sync_path'), type: 'text', value: savedPath}
            },
            onConfirm(form) {
                const target = String(form.target_path || '').trim();
                if (!target) return;
                try { localStorage.setItem(SYNC_PATH_STORAGE_KEY, target); } catch (_ignore) {}
                const compiled = InteractionCodec.compile([clip || Animation.selected].filter(Boolean), {includeCamera: true});
                if (typeof Blockbench !== 'undefined' && Blockbench.writeFile) {
                    Blockbench.writeFile(target, {content: JSON.stringify(compiled.document, null, 2)});
                    Blockbench.showQuickMessage(Locale.t('msg_quick_synced', {path: target}), 2400);
                }
            }
        }).show();
    }

    return {
        openStateMachineDialog,
        openMatcherDialog,
        openSocketsDialog,
        quickSyncExport,
        renderGraphSvg
    };
})();

const StudioPanel = (() => {
    let panel = null;
    let cssHandle = null;
    let vm = null;
    const eventCleanups = [];

    const STYLES = `
        .animcue-panel {
            display: flex;
            flex-direction: column;
            height: 100%;
            min-height: 0;
            font-size: 12px;
        }
        .animcue-bar {
            display: flex;
            align-items: center;
            height: 34px;
            padding: 0 6px;
            gap: 4px;
            border-bottom: 1px solid var(--color-border);
            flex-shrink: 0;
        }
        .animcue-bar .animcue-spacer {
            flex: 1;
        }
        .animcue-action-btn {
            display: inline-flex;
            align-items: center;
            gap: 3px;
            height: 24px;
            padding: 0 8px;
            border-radius: 4px;
            border: 1px solid var(--color-border);
            background: var(--color-button);
            color: var(--color-text);
            font-size: 11.5px;
            cursor: pointer;
            white-space: nowrap;
            transition: background 0.12s ease, border-color 0.12s ease;
        }
        .animcue-action-btn:hover {
            background: var(--color-selected);
            color: var(--color-light);
        }
        .animcue-action-btn.primary {
            background: var(--color-accent);
            border-color: var(--color-accent);
            color: var(--color-accent_text);
            font-weight: 500;
        }
        .animcue-action-btn.primary:hover {
            filter: brightness(1.08);
        }
        .animcue-action-btn i {
            font-size: 15px;
        }
        .animcue-tool {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 24px;
            height: 24px;
            cursor: pointer;
            color: var(--color-subtle_text);
            border-radius: 4px;
            transition: background 0.12s ease, color 0.12s ease;
        }
        .animcue-tool:hover {
            color: var(--color-light);
            background: var(--color-selected);
        }
        .animcue-tool i {
            font-size: 17px;
        }
        .animcue-body {
            flex: 1;
            overflow-y: auto;
            padding: 6px;
            display: flex;
            flex-direction: column;
            gap: 5px;
            min-height: 0;
        }
        .animcue-card {
            display: flex;
            align-items: center;
            gap: 7px;
            padding: 5px 8px;
            background: var(--color-back);
            border: 1px solid var(--color-border);
            border-radius: 5px;
            cursor: pointer;
            user-select: none;
            transition: border-color 0.12s ease, background 0.12s ease;
        }
        .animcue-card:hover {
            border-color: var(--color-subtle_text);
            background: var(--color-ui);
        }
        .animcue-card.selected {
            border-color: var(--color-accent);
            box-shadow: inset 3px 0 0 var(--color-accent);
            background: var(--color-ui);
        }
        .animcue-card.dimmed {
            opacity: 0.5;
        }
        .animcue-card.subject {
            cursor: default;
            background: var(--color-back);
        }
        .animcue-card.subject:hover {
            border-color: var(--color-border);
            background: var(--color-back);
        }
        .animcue-avatar {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 22px;
            border-radius: 4px;
            background: var(--color-button);
            color: var(--color-subtle_text);
            font-size: 11px;
            font-weight: 600;
            flex-shrink: 0;
        }
        .animcue-card.selected .animcue-avatar {
            background: var(--color-accent);
            color: var(--color-accent_text);
        }
        .animcue-avatar i {
            font-size: 15px;
        }
        .animcue-info {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
            gap: 1px;
        }
        .animcue-name-line {
            display: flex;
            align-items: center;
            gap: 5px;
            min-width: 0;
        }
        .animcue-name {
            font-size: 12.5px;
            font-weight: 500;
            color: var(--color-text);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .animcue-sub {
            font-size: 10.5px;
            color: var(--color-subtle_text);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .animcue-chip {
            display: inline-flex;
            align-items: center;
            height: 16px;
            padding: 0 5px;
            border-radius: 3px;
            font-size: 10px;
            font-weight: 500;
            background: var(--color-button);
            color: var(--color-subtle_text);
            flex-shrink: 0;
        }
        .animcue-chip.accent {
            background: rgba(62, 144, 255, 0.16);
            color: var(--color-accent);
            border: 1px solid rgba(62, 144, 255, 0.35);
        }
        .animcue-row-btns {
            display: flex;
            align-items: center;
            gap: 2px;
            flex-shrink: 0;
        }
        .animcue-row-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 22px;
            color: var(--color-subtle_text);
            border-radius: 4px;
            transition: background 0.1s ease, color 0.1s ease;
        }
        .animcue-row-btn:hover {
            color: var(--color-light);
            background: var(--color-button);
        }
        .animcue-row-btn i {
            font-size: 15px;
        }
        .animcue-group-label {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 2px 2px 0;
            font-size: 11px;
            color: var(--color-subtle_text);
        }
        .animcue-empty-box {
            padding: 14px 10px;
            text-align: center;
            color: var(--color-subtle_text);
            font-size: 11.5px;
            line-height: 1.5;
            background: var(--color-back);
            border: 1px dashed var(--color-border);
            border-radius: 5px;
        }
        .animcue-cam-add {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 5px;
            height: 28px;
            border-radius: 5px;
            border: 1px dashed var(--color-border);
            color: var(--color-subtle_text);
            font-size: 11.5px;
            cursor: pointer;
            transition: border-color 0.12s ease, color 0.12s ease, background 0.12s ease;
        }
        .animcue-cam-add:hover {
            border-color: var(--color-accent);
            color: var(--color-text);
            background: var(--color-back);
        }
        .animcue-cam-add i {
            font-size: 15px;
        }
        .animcue-footer {
            display: flex;
            align-items: center;
            justify-content: space-between;
            height: 24px;
            padding: 0 8px;
            border-top: 1px solid var(--color-border);
            font-size: 11px;
            color: var(--color-subtle_text);
            flex-shrink: 0;
        }
        .animcue-dot {
            display: inline-block;
            width: 6px;
            height: 6px;
            border-radius: 50%;
            margin-right: 5px;
            background: var(--color-subtle_text);
            vertical-align: middle;
        }
        .animcue-dot.on {
            background: #4ade80;
            box-shadow: 0 0 5px rgba(74, 222, 128, 0.5);
        }
    `;

    function snapshot() {
        const hasProject = StudioDialogs.ready();
        const palLinked = PalBridge.isAvailable();
        const palVersion = PalBridge.version();
        const primaryRig = hasProject ? PalBridge.detectPrimaryRig() : null;
        const selectedRoot = hasProject ? Participants.rootOf(Group.first_selected ?? Outliner.selected[0]) : null;
        const camera = hasProject ? SceneCameraRig.find() : null;
        const activeClip = hasProject && typeof Animation !== 'undefined' ? (Animation.selected || null) : null;
        const adaptive = activeClip && typeof AdaptiveConfig !== 'undefined' ? AdaptiveConfig.summary(activeClip) : null;

        const participants = hasProject ? Participants.roots().map((root, index) => {
            const slot = root[Participants.slotKey];
            const rig = PalBridge.detectParticipantRig(root);
            const warpCount = adaptive?.roleWarpCounts?.[slot.role] || 0;
            const ikCount = adaptive?.roleIkCounts?.[slot.role] || 0;
            return {
                uuid: root.uuid,
                index: index + 1,
                role: slot.role,
                type: slot.type,
                id: slot.id,
                visible: root.visibility !== false,
                selected: root === selectedRoot,
                warpCount,
                ikCount,
                rigBadge: rig ? (rig.preset === 'dragoncore' ? Locale.t('badge_dragoncore') : Locale.t('badge_pal')) : ''
            };
        }) : [];

        return {
            hasProject,
            palLinked,
            palStatus: palLinked ? Locale.t('badge_pal_linked', {version: palVersion}) : Locale.t('badge_pal_standalone'),
            palTooltip: palLinked ? Locale.t('tip_pal_linked') : Locale.t('tip_pal_standalone'),
            subjectName: hasProject ? (Project.name || Locale.t('panel_subject_unnamed')) : '',
            subjectRigBadge: primaryRig
                ? (primaryRig.preset === 'dragoncore' ? Locale.t('badge_dragoncore') : Locale.t('badge_pal'))
                : '',
            participants,
            hasCamera: Boolean(camera),
            cameraSelected: Boolean(camera && Group.first_selected === camera),
            activeClipName: activeClip ? activeClip.name : '',
            selectedRole: selectedRoot?.[Participants.slotKey]?.role || (participants[0]?.role || ''),
            adaptive
        };
    }

    function refresh() {
        if (!vm) return;
        Object.assign(vm, snapshot());
    }

    function groupByUuid(uuid) {
        return Participants.roots().find(group => group.uuid === uuid) || null;
    }

    function openAddMenu(event) {
        const anchor = event?.currentTarget instanceof HTMLElement ? event.currentTarget : event;
        new Menu([
            {
                name: Locale.t('menu_import_bbmodel'),
                icon: 'group_add',
                click: StudioDialogs.guard(() => StudioDialogs.importModelFile())
            },
            '_',
            {
                name: Locale.t('menu_import_pal_player'),
                icon: 'accessibility_new',
                click: StudioDialogs.guard(() => StudioDialogs.importPalPlayer('player'))
            },
            {
                name: Locale.t('menu_import_pal_dragoncore'),
                icon: 'sports_martial_arts',
                click: StudioDialogs.guard(() => StudioDialogs.importPalPlayer('dragoncore'))
            },
            '_',
            {
                name: Locale.t('menu_import_vanilla'),
                icon: 'person_add',
                click: StudioDialogs.guard(() => StudioDialogs.importVanilla())
            }
        ]).open(anchor);
    }

    function openActorMenu(uuid, index, total, event) {
        const root = groupByUuid(uuid);
        if (!root) return;
        const anchor = event?.type === 'contextmenu'
            ? event
            : (event?.currentTarget instanceof HTMLElement ? event.currentTarget : event);
        const items = [
            {
                name: Locale.t('tip_place_zero'),
                icon: 'open_with',
                click: StudioDialogs.guard(() => Participants.placeInViewport(root))
            },
            {
                name: Locale.t('tip_start_pos'),
                icon: 'place',
                click: StudioDialogs.guard(() => StudioDialogs.setStartPosition(root))
            },
            {
                name: Locale.t('tip_import_anim'),
                icon: 'file_upload',
                click: StudioDialogs.guard(() => StudioDialogs.importActorAnimationFile(root))
            },
            {
                name: Locale.t('tip_edit'),
                icon: 'edit',
                click: StudioDialogs.guard(() => StudioDialogs.editParticipant(root))
            },
            '_',
            {
                name: Locale.t('menu_manage_warp'),
                icon: 'timeline',
                click: StudioDialogs.guard(() => AdaptiveDialogs.manageWarp(root[Participants.slotKey].role))
            },
            {
                name: Locale.t('menu_manage_ik'),
                icon: 'precision_manufacturing',
                click: StudioDialogs.guard(() => AdaptiveDialogs.manageIk(root[Participants.slotKey].role))
            },
            '_'
        ];
        if (index > 0) {
            items.push({
                name: Locale.t('tip_move_up'),
                icon: 'arrow_upward',
                click: StudioDialogs.guard(() => Participants.moveOrder(root, -1))
            });
        }
        if (index < total - 1) {
            items.push({
                name: Locale.t('tip_move_down'),
                icon: 'arrow_downward',
                click: StudioDialogs.guard(() => Participants.moveOrder(root, 1))
            });
        }
        items.push(
            {
                name: Locale.t('tip_duplicate'),
                icon: 'content_copy',
                click: StudioDialogs.guard(() => Participants.duplicate(root))
            },
            {
                name: Locale.t('tip_remove'),
                icon: 'delete_outline',
                click: StudioDialogs.guard(() => StudioDialogs.confirmRemoveParticipant(root))
            }
        );
        new Menu(items).open(anchor);
    }

    function register() {
        if (typeof Blockbench !== 'undefined' && typeof Blockbench.addCSS === 'function') {
            cssHandle = Blockbench.addCSS(STYLES);
        }
        panel = new Panel('animcue_studio_panel', {
            id: 'animcue_studio_panel',
            name: Locale.t('panel_title'),
            icon: 'movie_creation',
            growable: true,
            resizable: true,
            default_position: {
                slot: 'left_bar',
                float_position: [0, 0],
                float_size: [280, 360],
                height: 310
            },
            insert_after: 'animations',
            component: {
                data() {
                    return snapshot();
                },
                mounted() {
                    vm = this;
                },
                beforeDestroy() {
                    if (vm === this) vm = null;
                },
                methods: {
                    t: (key, params) => Locale.t(key, params),
                    newScene: StudioDialogs.guard(() => SceneProject.createBlankScene()),
                    openAdd: (event) => openAddMenu(event),
                    openMenu: (uuid, idx, event) => openActorMenu(uuid, idx, Participants.roots().length, event),
                    selectActor(uuid) {
                        const root = groupByUuid(uuid);
                        if (root) {
                            root.select();
                            refresh();
                        }
                    },
                    toggleVis(uuid) {
                        const root = groupByUuid(uuid);
                        if (root) Participants.toggleVisibility(root);
                    },
                    placeZero(uuid) {
                        const root = groupByUuid(uuid);
                        if (root) Participants.placeInViewport(root);
                    },
                    moveActor(uuid, delta) {
                        const root = groupByUuid(uuid);
                        if (root) Participants.moveOrder(root, delta);
                    },
                    duplicateActor(uuid) {
                        const root = groupByUuid(uuid);
                        if (root) Participants.duplicate(root);
                    },
                    addCamera: StudioDialogs.guard(() => SceneCameraRig.add()),
                    selectCamera() {
                        const cam = SceneCameraRig.find();
                        if (cam) {
                            cam.select();
                            refresh();
                        }
                    },
                    placeCamera: StudioDialogs.guard(() => SceneCameraRig.focusForAnimate()),
                    lookCamera: StudioDialogs.guard(() => SceneCameraRig.lookThrough()),
                    removeCamera: StudioDialogs.guard(() => StudioDialogs.confirmRemoveCamera()),
                    insertEvent: StudioDialogs.guard(() => StudioDialogs.insertEventDialog()),
                    showTracks: StudioDialogs.guard(() => InteractionCodec.showActiveTracks()),
                    importScene: StudioDialogs.guard(() => StudioDialogs.importSceneFile()),
                    exportScene: StudioDialogs.guard(() => StudioDialogs.exportDialog()),
                    editBlend: StudioDialogs.guard(() => AdaptiveDialogs.editBlend()),
                    manageAnchors: StudioDialogs.guard(() => AdaptiveDialogs.manageAnchors()),
                    manageWarp() {
                        StudioDialogs.guard(() => AdaptiveDialogs.manageWarp(this.selectedRole))();
                    },
                    manageIk() {
                        StudioDialogs.guard(() => AdaptiveDialogs.manageIk(this.selectedRole))();
                    },
                    manageBranches: StudioDialogs.guard(() => AdaptiveDialogs.manageBranches()),
                    presetGrab: StudioDialogs.guard(() => AdaptiveDialogs.universalGrabPreset()),
                    openStateMachine: StudioDialogs.guard(() => StateMachineEditor.openStateMachineDialog(Animation.selected)),
                    openMatcher: StudioDialogs.guard(() => StateMachineEditor.openMatcherDialog(Animation.selected)),
                    openSockets: StudioDialogs.guard(() => StateMachineEditor.openSocketsDialog(Animation.selected)),
                    quickSync: StudioDialogs.guard(() => StateMachineEditor.quickSyncExport(Animation.selected)),
                    toggleGizmos() {
                        AdaptiveGizmos.setVisible(!AdaptiveGizmos.isVisible());
                        refresh();
                    },
                    toggleLiveIk() {
                        IkPreview.setEnabled(!IkPreview.isEnabled());
                        refresh();
                    },
                    cycleDummyScale() {
                        const order = ['player', 'baby_zombie', 'iron_golem', 'enderman'];
                        const next = order[(order.indexOf(IkPreview.currentDummyPreset()) + 1) % order.length];
                        const role = this.selectedRole || (this.participants[0] && this.participants[0].role);
                        if (role) IkPreview.applyDummyScaleToRole(role, next);
                        refresh();
                    }
                },
                template: `
                    <div class="animcue-panel">
                        <div class="animcue-bar" v-if="hasProject">
                            <div class="animcue-action-btn" :title="t('panel_btn_add')" @click="openAdd($event)">
                                <i class="material-icons">add</i><span>{{ t('panel_btn_add') }}</span>
                            </div>
                            <div class="animcue-tool" :title="t('panel_btn_event')" @click="insertEvent">
                                <i class="material-icons">flag</i>
                            </div>
                            <div class="animcue-tool" :title="t('panel_btn_tracks')" @click="showTracks">
                                <i class="material-icons">view_timeline</i>
                            </div>
                            <div class="animcue-spacer"></div>
                            <div class="animcue-tool" :title="t('toolbar_import')" @click="importScene">
                                <i class="material-icons">file_upload</i>
                            </div>
                            <div class="animcue-action-btn primary" :title="t('toolbar_export')" @click="exportScene">
                                <i class="material-icons">movie</i><span>{{ t('panel_btn_export') }}</span>
                            </div>
                        </div>

                        <div v-if="!hasProject" class="animcue-body">
                            <div class="animcue-empty-box">
                                <div>{{ t('panel_no_project') }}</div>
                                <div class="animcue-action-btn primary" style="margin-top:8px;" @click="newScene">
                                    <i class="material-icons">add</i><span>{{ t('panel_create_scene') }}</span>
                                </div>
                            </div>
                        </div>

                        <div v-else class="animcue-body">
                            <div class="animcue-card subject" :title="subjectName">
                                <div class="animcue-avatar"><i class="material-icons">deployed_code</i></div>
                                <div class="animcue-info">
                                    <div class="animcue-name-line">
                                        <span class="animcue-name">{{ subjectName }}</span>
                                    </div>
                                    <div class="animcue-sub">{{ t('badge_subject') }}</div>
                                </div>
                                <span v-if="subjectRigBadge" class="animcue-chip accent">{{ subjectRigBadge }}</span>
                            </div>

                            <div class="animcue-group-label">
                                <span>{{ t('panel_participants_heading') }}</span>
                                <span>{{ participants.length }}</span>
                            </div>

                            <div v-if="!participants.length" class="animcue-empty-box">
                                {{ t('panel_empty_participants') }}
                            </div>

                            <div v-for="(actor, idx) in participants" :key="actor.uuid"
                                 class="animcue-card"
                                 :class="{selected: actor.selected, dimmed: !actor.visible}"
                                 @click="selectActor(actor.uuid)"
                                 @dblclick="placeZero(actor.uuid)"
                                 @contextmenu.prevent="openMenu(actor.uuid, idx, $event)">
                                <div class="animcue-avatar">{{ actor.index }}</div>
                                <div class="animcue-info">
                                    <div class="animcue-name-line">
                                        <span class="animcue-name">{{ actor.role }}</span>
                                        <span v-if="actor.rigBadge" class="animcue-chip accent">{{ actor.rigBadge }}</span>
                                        <span v-if="actor.warpCount" class="animcue-chip">W:{{ actor.warpCount }}</span>
                                        <span v-if="actor.ikCount" class="animcue-chip">IK:{{ actor.ikCount }}</span>
                                    </div>
                                    <div class="animcue-sub">{{ actor.id }}</div>
                                </div>
                                <div class="animcue-row-btns" @click.stop>
                                    <div class="animcue-row-btn" :title="t('tip_place_zero')" @click="placeZero(actor.uuid)">
                                        <i class="material-icons">open_with</i>
                                    </div>
                                    <div class="animcue-row-btn" :title="t('tip_toggle_vis')" @click="toggleVis(actor.uuid)">
                                        <i class="material-icons">{{ actor.visible ? 'visibility' : 'visibility_off' }}</i>
                                    </div>
                                    <div class="animcue-row-btn" :title="t('tip_more')" @click="openMenu(actor.uuid, idx, $event)">
                                        <i class="material-icons">more_vert</i>
                                    </div>
                                </div>
                            </div>

                            <div v-if="hasCamera" class="animcue-card" :class="{selected: cameraSelected}"
                                 @click="selectCamera" @dblclick="placeCamera">
                                <div class="animcue-avatar"><i class="material-icons">videocam</i></div>
                                <div class="animcue-info">
                                    <div class="animcue-name">{{ t('badge_camera') }}</div>
                                    <div class="animcue-sub">{{ t('panel_camera_ready') }}</div>
                                </div>
                                <div class="animcue-row-btns" @click.stop>
                                    <div class="animcue-row-btn" :title="t('tip_place_camera')" @click="placeCamera">
                                        <i class="material-icons">open_with</i>
                                    </div>
                                    <div class="animcue-row-btn" :title="t('tip_look_camera')" @click="lookCamera">
                                        <i class="material-icons">center_focus_strong</i>
                                    </div>
                                    <div class="animcue-row-btn" :title="t('tip_remove')" @click="removeCamera">
                                        <i class="material-icons">delete_outline</i>
                                    </div>
                                </div>
                            </div>
                            <div v-else class="animcue-cam-add" @click="addCamera">
                                <i class="material-icons">videocam</i><span>{{ t('panel_btn_add_camera') }}</span>
                            </div>

                            <div class="animcue-group-label" style="margin-top:4px;">
                                <span>{{ t('panel_adaptive_heading') }}</span>
                                <span v-if="activeClipName" style="max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ activeClipName }}</span>
                            </div>
                            <div v-if="!adaptive" class="animcue-empty-box" style="padding:8px;">
                                {{ t('panel_adaptive_no_clip') }}
                            </div>
                            <template v-else>
                                <div class="animcue-card" @click="editBlend">
                                    <div class="animcue-avatar"><i class="material-icons">gradient</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name">{{ t('adaptive_blend') }}</div>
                                        <div class="animcue-sub">{{ adaptive.hasBlend ? t('adaptive_blend_summary', {in: adaptive.blendIn, out: adaptive.blendOut, mode: adaptive.blendOutMode}) : t('adaptive_blend_off') }}</div>
                                    </div>
                                </div>
                                <div class="animcue-card" @click="manageAnchors">
                                    <div class="animcue-avatar"><i class="material-icons">my_location</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name-line">
                                            <span class="animcue-name">{{ t('adaptive_anchors') }}</span>
                                            <span v-if="adaptive.anchorCount" class="animcue-chip accent">{{ adaptive.anchorCount }}</span>
                                        </div>
                                        <div class="animcue-sub">{{ adaptive.anchorCount ? adaptive.anchorIds.join(', ') : t('adaptive_anchors_empty') }}</div>
                                    </div>
                                </div>
                                <div class="animcue-card" @click="manageWarp">
                                    <div class="animcue-avatar"><i class="material-icons">timeline</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name-line">
                                            <span class="animcue-name">{{ t('adaptive_warp') }}</span>
                                            <span v-if="adaptive.warpCount" class="animcue-chip accent">{{ adaptive.warpCount }}</span>
                                        </div>
                                        <div class="animcue-sub">{{ adaptive.warpCount ? (selectedRole || '—') : t('adaptive_warp_empty') }}</div>
                                    </div>
                                </div>
                                <div class="animcue-card" @click="manageIk">
                                    <div class="animcue-avatar"><i class="material-icons">precision_manufacturing</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name-line">
                                            <span class="animcue-name">{{ t('adaptive_ik') }}</span>
                                            <span v-if="adaptive.ikCount" class="animcue-chip accent">{{ adaptive.ikCount }}</span>
                                        </div>
                                        <div class="animcue-sub">{{ adaptive.ikCount ? (selectedRole || '—') : t('adaptive_ik_empty') }}</div>
                                    </div>
                                </div>
                                <div class="animcue-card" @click="manageBranches">
                                    <div class="animcue-avatar"><i class="material-icons">call_split</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name-line">
                                            <span class="animcue-name">{{ t('adaptive_branches') }}</span>
                                            <span v-if="adaptive.branchCount" class="animcue-chip accent">{{ adaptive.branchCount }}</span>
                                        </div>
                                        <div class="animcue-sub">{{ adaptive.branchCount ? adaptive.branchCount : t('adaptive_branches_empty') }}</div>
                                    </div>
                                </div>
                                <div class="animcue-card" @click="openStateMachine">
                                    <div class="animcue-avatar"><i class="material-icons">account_tree</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name-line">
                                            <span class="animcue-name">{{ t('adaptive_fsm') }}</span>
                                            <span v-if="adaptive.stateCount" class="animcue-chip accent">{{ adaptive.stateCount }}</span>
                                        </div>
                                        <div class="animcue-sub">{{ adaptive.stateCount ? t('adaptive_fsm_summary', {count: adaptive.stateCount}) : t('adaptive_fsm_empty') }}</div>
                                    </div>
                                </div>
                                <div class="animcue-card" @click="openMatcher">
                                    <div class="animcue-avatar"><i class="material-icons">rule</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name">{{ t('adaptive_matcher') }}</div>
                                        <div class="animcue-sub">{{ adaptive.hasMatch ? t('adaptive_matcher_on') : t('adaptive_matcher_off') }}</div>
                                    </div>
                                </div>
                                <div class="animcue-card" @click="openSockets">
                                    <div class="animcue-avatar"><i class="material-icons">hub</i></div>
                                    <div class="animcue-info">
                                        <div class="animcue-name-line">
                                            <span class="animcue-name">{{ t('adaptive_sockets') }}</span>
                                            <span v-if="adaptive.socketCount" class="animcue-chip accent">{{ adaptive.socketCount }}</span>
                                        </div>
                                        <div class="animcue-sub">{{ adaptive.socketCount ? adaptive.socketCount : t('adaptive_sockets_empty') }}</div>
                                    </div>
                                </div>
                                <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">
                                    <div class="animcue-action-btn" @click="toggleGizmos"><i class="material-icons">3d_rotation</i><span>{{ t('btn_toggle_gizmos') }}</span></div>
                                    <div class="animcue-action-btn" @click="toggleLiveIk"><i class="material-icons">accessibility_new</i><span>{{ t('btn_live_ik') }}</span></div>
                                    <div class="animcue-action-btn" @click="cycleDummyScale"><i class="material-icons">height</i><span>{{ t('btn_dummy_scale') }}</span></div>
                                    <div class="animcue-action-btn" @click="quickSync"><i class="material-icons">sync</i><span>{{ t('btn_quick_sync') }}</span></div>
                                </div>
                                <div v-if="participants.length >= 2" class="animcue-cam-add" :title="t('adaptive_preset_grab_tip')" @click="presetGrab">
                                    <i class="material-icons">auto_fix_high</i><span>{{ t('adaptive_preset_grab') }}</span>
                                </div>
                            </template>
                        </div>

                        <div class="animcue-footer" :title="palTooltip">
                            <span><span class="animcue-dot" :class="{on: palLinked}"></span>{{ palStatus }}</span>
                            <span v-if="hasProject">{{ participants.length === 1 ? t('panel_footer_actor_one') : t('panel_footer_actor_many', {count: participants.length}) }}</span>
                        </div>
                    </div>
                `
            }
        });

        const hook = event => {
            const handler = () => refresh();
            Blockbench.on(event, handler);
            eventCleanups.push(() => Blockbench.removeListener(event, handler));
        };
        ['select_project', 'close_project', 'update_selection', 'finished_edit', 'select_mode', 'load_project', 'select_animation'].forEach(hook);
        eventCleanups.push(PalBridge.onChange(() => refresh()));

        return {
            delete() {
                while (eventCleanups.length) eventCleanups.pop()();
                if (panel) panel.delete();
                panel = null;
                vm = null;
                if (cssHandle) cssHandle.delete();
                cssHandle = null;
            }
        };
    }

    return {register, refresh};
})();

const StudioMenus = (() => {
    const cleanups = [];

    function register() {
        const ready = StudioDialogs.ready;
        const guard = StudioDialogs.guard;

        const addAction = (id, nameKey, icon, condition, click) => {
            const action = new Action(id, {name: Locale.t(nameKey), icon, condition, click: guard(click)});
            cleanups.push(() => action.delete());
            return action;
        };

        const actNewScene = addAction('animcue_new_scene', 'menu_new_scene', 'movie_creation', true, () => SceneProject.createBlankScene());
        const actImportFile = addAction('animcue_import_participant', 'menu_import_bbmodel', 'group_add', ready, () => StudioDialogs.importModelFile());
        const actImportPal = addAction('animcue_import_pal_player', 'menu_import_pal_player', 'accessibility_new', ready, () => StudioDialogs.importPalPlayer('player'));
        const actImportDc = addAction('animcue_import_pal_dragoncore', 'menu_import_pal_dragoncore', 'sports_martial_arts', ready, () => StudioDialogs.importPalPlayer('dragoncore'));
        const actImportVanilla = addAction('animcue_import_vanilla', 'menu_import_vanilla', 'person_add', ready, () => StudioDialogs.importVanilla());
        const actAddCamera = addAction('animcue_add_camera', 'menu_add_camera', 'videocam', ready, () => SceneCameraRig.add());
        const actLookCamera = addAction('animcue_look_camera', 'menu_look_camera', 'center_focus_strong', () => ready() && Boolean(SceneCameraRig.find()), () => SceneCameraRig.lookThrough());
        const actEditSlot = addAction('animcue_edit_participant', 'menu_edit_participant', 'edit', ready, () => StudioDialogs.editParticipant());
        const actPlaceViewport = addAction('animcue_place_in_viewport', 'menu_place_viewport', 'open_with', ready, () => Participants.placeInViewport());
        const actStartPos = addAction('animcue_start_position', 'menu_set_start_pos', 'place', ready, () => StudioDialogs.setStartPosition());
        const actImportActorAnim = addAction('animcue_import_actor_anim', 'menu_import_actor_anim', 'file_upload', ready, () => StudioDialogs.importActorAnimationFile());
        const actInsertEvent = addAction('animcue_insert_event', 'menu_add_event', 'flag', ready, () => StudioDialogs.insertEventDialog());
        const actShowTracks = addAction('animcue_show_tracks', 'menu_show_tracks', 'view_timeline', () => ready() && Boolean(Animation.selected), () => InteractionCodec.showActiveTracks());
        const actEditBlend = addAction('animcue_edit_blend', 'menu_edit_blend', 'gradient', ready, () => AdaptiveDialogs.editBlend());
        const actManageAnchors = addAction('animcue_manage_anchors', 'menu_manage_anchors', 'my_location', ready, () => AdaptiveDialogs.manageAnchors());
        const actManageWarp = addAction('animcue_manage_warp', 'menu_manage_warp', 'timeline', ready, () => AdaptiveDialogs.manageWarp());
        const actManageIk = addAction('animcue_manage_ik', 'menu_manage_ik', 'precision_manufacturing', ready, () => AdaptiveDialogs.manageIk());
        const actManageBranches = addAction('animcue_manage_branches', 'menu_manage_branches', 'call_split', ready, () => AdaptiveDialogs.manageBranches());
        const actPresetGrab = addAction('animcue_preset_grab', 'menu_preset_grab', 'auto_fix_high', () => ready() && Participants.roots().length >= 2, () => AdaptiveDialogs.universalGrabPreset());
        const actImportScene = addAction('animcue_import_scene', 'menu_import_scene', 'file_upload', ready, () => StudioDialogs.importSceneFile());
        const actExportDialog = addAction('animcue_export_dialog', 'menu_export_scene', 'movie', ready, () => StudioDialogs.exportDialog());
        const actExportSelected = addAction('animcue_export_selected', 'menu_export_selected', 'movie', ready, () => StudioDialogs.exportDialog('selected'));
        const actExportAll = addAction('animcue_export_all', 'menu_export_all', 'video_library', ready, () => StudioDialogs.exportDialog('all'));

        // File menu entries
        MenuBar.addAction(actNewScene, 'file.new');
        MenuBar.addAction(actImportScene, 'file.import');
        MenuBar.addAction(actExportDialog, 'file.export');

        // Grouped submenu under Tools (keeps Blockbench's Tools menu clean)
        const toolsSubmenu = {
            id: 'animcue_tools_menu',
            name: Locale.t('menu_root'),
            icon: 'movie_creation',
            condition: ready,
            children: [
                {
                    id: 'animcue_add_submenu',
                    name: Locale.t('menu_add_participant'),
                    icon: 'group_add',
                    children: [actImportFile, actImportPal, actImportDc, actImportVanilla]
                },
                actAddCamera,
                actLookCamera,
                '_',
                actPlaceViewport,
                actStartPos,
                actEditSlot,
                actImportActorAnim,
                '_',
                actInsertEvent,
                actShowTracks,
                {
                    id: 'animcue_adaptive_submenu',
                    name: Locale.t('menu_adaptive_root'),
                    icon: 'auto_fix_high',
                    children: [actEditBlend, actManageAnchors, actManageWarp, actManageIk, actManageBranches, '_', actPresetGrab]
                },
                '_',
                actImportScene,
                actExportSelected,
                actExportAll
            ]
        };
        MenuBar.addAction(toolsSubmenu, 'tools');
        cleanups.push(() => MenuBar.menus?.tools?.removeAction(toolsSubmenu));

        // Animation menu shortcut
        MenuBar.addAction(actShowTracks, 'animation');
        MenuBar.addAction(actInsertEvent, 'animation');

        // Outliner right-click context menu on participant root or descendant groups
        const outlinerSubmenu = {
            id: 'animcue_outliner_menu',
            name: Locale.t('menu_root'),
            icon: 'movie_creation',
            condition: () => ready() && Boolean(Participants.rootOf(Group.first_selected)),
            children: [
                {
                    name: Locale.t('menu_select_root'),
                    icon: 'account_tree',
                    click: guard(() => Participants.selectedRoot().select())
                },
                {
                    name: Locale.t('menu_place_viewport'),
                    icon: 'open_with',
                    click: guard(() => Participants.placeInViewport())
                },
                {
                    name: Locale.t('menu_set_start_pos'),
                    icon: 'place',
                    click: guard(() => StudioDialogs.setStartPosition())
                },
                {
                    name: Locale.t('menu_import_actor_anim'),
                    icon: 'file_upload',
                    click: guard(() => StudioDialogs.importActorAnimationFile())
                },
                {
                    name: Locale.t('menu_edit_participant'),
                    icon: 'edit',
                    click: guard(() => StudioDialogs.editParticipant())
                },
                '_',
                {
                    name: Locale.t('menu_duplicate_participant'),
                    icon: 'content_copy',
                    click: guard(() => Participants.duplicate(Participants.selectedRoot()))
                },
                {
                    name: Locale.t('menu_remove_participant'),
                    icon: 'delete_outline',
                    click: guard(() => StudioDialogs.confirmRemoveParticipant())
                }
            ]
        };
        if (Group?.prototype?.menu && typeof Group.prototype.menu.addAction === 'function') {
            Group.prototype.menu.addAction(outlinerSubmenu);
            cleanups.push(() => Group.prototype.menu.removeAction(outlinerSubmenu));
        }

        // Animation panel toolbar quick actions (matching pal_bend_player_tools ergonomics)
        const attachToolbar = () => {
            if (!globalThis.Toolbars?.animations || typeof Toolbars.animations.add !== 'function') return;
            const toolbar = Toolbars.animations;
            const has = id => Array.isArray(toolbar.children) && toolbar.children.some(item => item === id || item?.id === id);
            if (!has(actExportDialog.id)) {
                toolbar.add(actExportDialog);
                cleanups.push(() => toolbar.remove?.(actExportDialog));
            }
        };
        attachToolbar();
        const timer = setTimeout(attachToolbar, 250);
        cleanups.push(() => clearTimeout(timer));

        return {
            delete() {
                while (cleanups.length) {
                    try { cleanups.pop()(); } catch (_ignore) {}
                }
            }
        };
    }

    return {register};
})();

const cleanup = [];

Plugin.register('animcue_studio', {
    title: 'AnimCue Studio',
    author: 'kltyton',
    description: 'Animate multiple models and a scene camera on one Blockbench timeline, with PAL / MoreRotation bend support.',
    icon: 'icon.png',
    tags: ['Minecraft: Java Edition', 'Animation', 'Tools'],
    version: '0.6.0',
    min_version: '5.0.0',
    variant: 'both',
    await_loading: true,
    creation_date: '2026/11/24',
    website: 'https://github.com/kltyton/AnimCue-Studio/wiki',
    repository: 'https://github.com/kltyton/AnimCue-Studio',
    bug_tracker: 'https://github.com/kltyton/AnimCue-Studio/issues',
    onload() {
        Locale.register();
        cleanup.push(...Participants.register());
        cleanup.push(AdaptiveConfig.register());
        cleanup.push(AdaptiveGizmos.register());
        cleanup.push(SceneCameraRig.register());
        cleanup.push(PalBridge.register());
        cleanup.push(SceneProject.register());
        cleanup.push(InteractionCodec.hookNativeImport());
        cleanup.push(StudioPanel.register());
        cleanup.push(StudioMenus.register());
        StudioPanel.refresh();
    },
    onunload() {
        for (const entry of cleanup.splice(0).reverse()) {
            try { entry.delete(); } catch (_ignore) {}
        }
    }
});

})();
