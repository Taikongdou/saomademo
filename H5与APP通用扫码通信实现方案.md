# H5与APP通用扫码通信及路由自治架构方案（完整版）

## 1. 核心架构设计与升级目标

针对原有的痛点，我们重新设计了 **“APP 提供基础能力，H5 负责业务路由”** 的松耦合架构。

### 1.1 核心设计理念

- **能力下沉，路由自治**：APP 降级为“纯粹的扫码工具”，只负责调起摄像头和原样回传扫码内容。H5 拿到内容后，自主决定是请求后端接口、弹窗提示，还是进行页面跳转。
- **配置化零代码接入**：采用 `source`（系统唯一标识）机制。未来新增任何第三方系统，APP 端 **0 代码修改**，只需给第三方分配一个 `source` 标识即可完美接入。
- **100% 杜绝消息串发**：
  - **物理隔离**：APP 端利用 `evalJS` 技术，精准锁定“当前用户正在操作的 Webview 实例”注入结果，被压在后台的页面物理上绝对无法接收到指令。
  - **逻辑校验**：H5 接收端核验 `source` 标识，形成“发信-收信”的双向握手确认。

### 1.2 预期业务价值

- **极大降低研发成本**：解耦后，第三方业务线的迭代完全独立，不再依赖 APP 团队的排期与发版。
- **提升系统稳定性**：彻底解决消息串发和路由错乱问题，架构更加健壮。
- **用户体验对标原生**：深度拦截并优化了物理返回键，H5 体验无限趋近原生应用。

***

## 2. 系统交互完整时序图

为了更直观地理解防串发和通信逻辑，请参考以下交互时序：

```mermaid
sequenceDiagram
    autonumber
    participant H5 as H5端 (第三方系统)
    participant APP as APP端 (Webview容器)
    
    H5->>APP: 1. 发起请求: { action: 'scanQrCode', source: 'assets_system' }
    Note right of APP: 拦截指令并暂存 source 标识
    APP->>APP: 2. 唤起原生摄像头扫码
    APP->>APP: 3. 扫码成功，提取扫码结果
    Note right of APP: 物理寻址：找到当前活跃的 Webview 实例
    APP-->>H5: 4. 精准回传: 执行 window.onAppScanQrCodeResult(数据)
    Note left of H5: 逻辑校验：核对 source 是否为自身标识
    H5->>H5: 5. 后续业务处理由h5端完成
```

1. **\[H5端] 发起请求**：用户点击扫码，H5 向 APP 发送指令 `{ action: 'scanQrCode', source: 'assets_system' }`。
2. **\[APP端] 拦截并记录**：APP 拦截到指令，将 `source` 存入当前页面的临时变量，并唤起系统摄像头。
3. **\[APP端] 扫码与物理寻址**：扫码成功后，APP 提取结果，找到当前处于活跃状态的 Webview 实例对象。
4. **\[APP端] 精准回传**：APP 通过 `evalJS` 将包含原 `source` 和 `scanResult` 的数据注入该 Webview。
5. **\[H5端] 校验与业务分发**：H5 触发全局回调 `window.onAppScanQrCodeResult`。校验 `source` 为自己后，提取内容。后续业务处理由h5端完成

***

## 3. 详细实施规范（研发执行标准）

### 3.1 APP端核心改造实现

APP 端承载 H5 的页面（`weviewPageth.vue`）主要完成三大核心改造：

1. **净化消息分发**：不再代 H5 跳转，仅拦截 `scanQrCode` 动作。
2. **扫码回调防串发**：
   ```javascript
   // 扫码成功后，精准获取当前 APP 页面的 webview 实例（物理隔离）
   let currentWebview = that.$scope.$getAppWebview();
   let wv = currentWebview.children()[0];

   // 携带原 source 原样回传
   let resultData = { action: 'scanQrCodeResult', scanResult: res.result, source: that.currentScanSource };
   wv.evalJS(`window.onAppScanQrCodeResult(${JSON.stringify(resultData)})`);
   ```
3. **优化后退体验（接管物理返回）**：
   ```javascript
   onBackPress(options) {
       // 检查 H5 内部 history 是否可后退，若可后退则执行 wv.back()，否则关闭容器页
   }
   ```

### 3.2 第三方 H5 团队接入规范

任何接入的第三方团队，只需按照以下两步标准化对接：

**步骤一：唤起 APP 扫码（携带身份标识）**

```javascript
uni.postMessage({
    data: { action: 'scanQrCode', source: '分配的系统标识' }
});
```

**步骤二：全局接收与路由自治**

```javascript
window.onAppScanQrCodeResult = function(data) {
    // 1. 校验身份，防串发
    if (data.source !== '分配的系统标识') return; 

    // 2. 自治路由与业务逻辑
    if (data.scanResult.startsWith('http')) {
        window.location.href = data.scanResult; // 是链接，直接在当前容器内跳转
    } else {
        // 是纯编号，自行请求接口换取数据后再做前端路由跳转
        fetchDetail(data.scanResult).then(res => { /* 路由跳转 */ });
    }
};
```

***

## 4. 总结与后续规划

本方案以最小的改造成本，彻底理清了 APP 与 H5 的边界。不仅解决了历史遗留的路由错乱和消息串发 Bug，更为未来平台化、多业务线的快速接入奠定了坚实的底层架构基础。
