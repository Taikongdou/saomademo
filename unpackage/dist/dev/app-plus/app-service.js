if (typeof Promise !== "undefined" && !Promise.prototype.finally) {
  Promise.prototype.finally = function(callback) {
    const promise = this.constructor;
    return this.then(
      (value) => promise.resolve(callback()).then(() => value),
      (reason) => promise.resolve(callback()).then(() => {
        throw reason;
      })
    );
  };
}
;
if (typeof uni !== "undefined" && uni && uni.requireGlobal) {
  const global = uni.requireGlobal();
  ArrayBuffer = global.ArrayBuffer;
  Int8Array = global.Int8Array;
  Uint8Array = global.Uint8Array;
  Uint8ClampedArray = global.Uint8ClampedArray;
  Int16Array = global.Int16Array;
  Uint16Array = global.Uint16Array;
  Int32Array = global.Int32Array;
  Uint32Array = global.Uint32Array;
  Float32Array = global.Float32Array;
  Float64Array = global.Float64Array;
  BigInt64Array = global.BigInt64Array;
  BigUint64Array = global.BigUint64Array;
}
;
if (uni.restoreGlobal) {
  uni.restoreGlobal(Vue, weex, plus, setTimeout, clearTimeout, setInterval, clearInterval);
}
(function(vue) {
  "use strict";
  function formatAppLog(type, filename, ...args) {
    if (uni.__log__) {
      uni.__log__(type, filename, ...args);
    } else {
      console[type].apply(console, [...args, filename]);
    }
  }
  const _export_sfc = (sfc, props) => {
    const target = sfc.__vccOpts || sfc;
    for (const [key, val] of props) {
      target[key] = val;
    }
    return target;
  };
  const _sfc_main$2 = {
    data() {
      return {
        h5Url: "http://192.168.101.72:5500/pages/scan-h5/scan-h5.html",
        isScanning: false,
        currentScanSource: null
      };
    },
    onLoad(options) {
      if (options && options.url) {
        this.h5Url = decodeURIComponent(options.url);
      }
      formatAppLog("log", "at pages/scan-host/scan-host.vue:14", "【扫码通信】H5 地址:", this.h5Url);
    },
    onBackPress(options) {
      formatAppLog("log", "at pages/scan-host/scan-host.vue:17", "【扫码通信】onBackPress:", options);
      if (options.from === "navigateBack") {
        return false;
      }
      const wv = this.getChildWebview();
      if (wv) {
        wv.canBack((e) => {
          if (e.canBack) {
            wv.back();
          } else {
            uni.navigateBack();
          }
        });
        return true;
      }
      return false;
    },
    methods: {
      onMessage(data) {
        formatAppLog("log", "at pages/scan-host/scan-host.vue:41", "====== 接收到 H5 消息 ======");
        formatAppLog("log", "at pages/scan-host/scan-host.vue:42", "完整消息数据:", JSON.stringify(data));
        try {
          const msg = this.normalizeMessage(data);
          formatAppLog("log", "at pages/scan-host/scan-host.vue:46", "解析到的消息:", msg);
          if (!msg) {
            return;
          }
          if (msg.scancode) {
            this.currentScanSource = msg.source || "legacy";
            this.scancode();
            return;
          }
          if (msg.action === "scanQrCode") {
            formatAppLog("log", "at pages/scan-host/scan-host.vue:61", "【扫码通信】接收到 H5 扫码请求, 来源 source:", msg.source);
            this.currentScanSource = msg.source || "legacy";
            this.scancode();
            return;
          }
          formatAppLog("log", "at pages/scan-host/scan-host.vue:67", "【扫码通信】非扫码消息，保持透传/忽略:", msg);
        } catch (e) {
          formatAppLog("log", "at pages/scan-host/scan-host.vue:69", "解析消息失败:", e);
        }
      },
      normalizeMessage(eventData) {
        const list = eventData && eventData.detail && eventData.detail.data;
        let msg = Array.isArray(list) ? list[0] : list;
        if (typeof msg === "string") {
          try {
            msg = JSON.parse(msg);
          } catch (e) {
            msg = { action: msg };
          }
        }
        if (msg && msg.data && typeof msg.data === "object") {
          return msg.data;
        }
        return msg || null;
      },
      async scancode() {
        formatAppLog("log", "at pages/scan-host/scan-host.vue:93", "====== 进入 scancode 方法 ======");
        if (this.isScanning) {
          formatAppLog("log", "at pages/scan-host/scan-host.vue:96", "【扫码通信】已有扫码进行中，忽略重复请求");
          return;
        }
        this.isScanning = true;
        const platform = uni.getSystemInfoSync().platform;
        formatAppLog("log", "at pages/scan-host/scan-host.vue:104", "当前设备平台:", platform);
        if (platform === "android") {
          plus.android.requestPermissions(
            ["android.permission.CAMERA"],
            (result) => {
              if (result.granted && result.granted.length > 0) {
                this.saomaapi();
              } else {
                this.isScanning = false;
                this.sendResultToH5({
                  status: "fail",
                  msg: "未获得相机权限"
                });
                this.currentScanSource = null;
                uni.showModal({
                  title: "提示",
                  content: "应用未获得相机权限点击确定按钮前往设置中开启！",
                  showCancel: false,
                  confirmText: "确定",
                  success: function(res) {
                    if (res.confirm) {
                      plus.runtime.openURL("app-settings:");
                    }
                  }
                });
              }
            },
            (error) => {
              this.isScanning = false;
              formatAppLog("error", "at pages/scan-host/scan-host.vue:134", "权限请求失败", error);
              this.sendResultToH5({
                status: "fail",
                msg: "相机权限请求失败"
              });
              this.currentScanSource = null;
            }
          );
        } else if (platform === "ios") {
          this.saomaapi();
        } else {
          this.saomaapi();
        }
      },
      saomaapi() {
        formatAppLog("log", "at pages/scan-host/scan-host.vue:156", "====== 进入 saomaapi 方法，准备调用 uni.scanCode ======");
        uni.scanCode({
          scanType: ["qrCode", "barCode"],
          success: (res) => {
            formatAppLog("log", "at pages/scan-host/scan-host.vue:161", "====== uni.scanCode 扫码成功 ======");
            formatAppLog("log", "at pages/scan-host/scan-host.vue:162", "扫码结果整体:", res);
            formatAppLog("log", "at pages/scan-host/scan-host.vue:163", "条码类型：" + res.scanType);
            formatAppLog("log", "at pages/scan-host/scan-host.vue:164", "条码内容：" + res.result);
            this.sendResultToH5({
              status: "success",
              scanResult: res.result,
              scanType: res.scanType
            });
          },
          fail: (error) => {
            formatAppLog("error", "at pages/scan-host/scan-host.vue:173", "扫码失败:", error);
            this.sendResultToH5({
              status: "fail",
              msg: error && error.errMsg ? error.errMsg : "扫码失败"
            });
          },
          complete: () => {
            this.isScanning = false;
            this.currentScanSource = null;
          }
        });
      },
      getChildWebview() {
        const currentWebview = this.$scope && this.$scope.$getAppWebview ? this.$scope.$getAppWebview() : null;
        const children = currentWebview ? currentWebview.children() : [];
        formatAppLog("log", "at pages/scan-host/scan-host.vue:193", "当前 Webview 子窗口数量:", children.length);
        return children.length > 0 ? children[0] : null;
      },
      sendResultToH5(payload) {
        formatAppLog("log", "at pages/scan-host/scan-host.vue:203", "====== 准备回传结果给 H5 ======");
        formatAppLog("log", "at pages/scan-host/scan-host.vue:204", "原始结果:", payload);
        formatAppLog("log", "at pages/scan-host/scan-host.vue:205", "来源标识:", this.currentScanSource);
        const wv = this.getChildWebview();
        if (!wv) {
          formatAppLog("warn", "at pages/scan-host/scan-host.vue:210", "【扫码通信】警告：未能找到目标 webview 实例，回传失败！");
          return;
        }
        const resultData = {
          action: "scanQrCodeResult",
          status: payload.status,
          scanResult: payload.scanResult || "",
          scanType: payload.scanType || "",
          msg: payload.msg || "",
          source: this.currentScanSource || "legacy"
        };
        const jsCode = `window.onAppScanQrCodeResult(${JSON.stringify(resultData)})`;
        formatAppLog("log", "at pages/scan-host/scan-host.vue:224", "【扫码通信】回传数据包:", JSON.stringify(resultData));
        formatAppLog("log", "at pages/scan-host/scan-host.vue:225", "即将执行的 JS 代码:", jsCode);
        wv.evalJS(jsCode);
        formatAppLog("log", "at pages/scan-host/scan-host.vue:228", "====== JS 代码执行指令已发送 ======");
      }
    }
  };
  function _sfc_render$1(_ctx, _cache, $props, $setup, $data, $options) {
    return vue.openBlock(), vue.createElementBlock("view", { class: "container" }, [
      vue.createElementVNode("web-view", {
        src: $data.h5Url,
        style: { "softinput-mode": "adjustResize" },
        onMessage: _cache[0] || (_cache[0] = (...args) => $options.onMessage && $options.onMessage(...args))
      }, null, 40, ["src"])
    ]);
  }
  const PagesScanHostScanHost = /* @__PURE__ */ _export_sfc(_sfc_main$2, [["render", _sfc_render$1], ["__scopeId", "data-v-c2139afe"], ["__file", "/Users/tiankundong/userTian/saomademo/pages/scan-host/scan-host.vue"]]);
  const _imports_0 = "/static/logo.png";
  const _sfc_main$1 = {
    data() {
      return {
        title: "Hello"
      };
    },
    onLoad() {
    },
    methods: {}
  };
  function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
    return vue.openBlock(), vue.createElementBlock("view", { class: "content" }, [
      vue.createElementVNode("image", {
        class: "logo",
        src: _imports_0
      }),
      vue.createElementVNode("view", { class: "text-area" }, [
        vue.createElementVNode(
          "text",
          { class: "title" },
          vue.toDisplayString($data.title),
          1
          /* TEXT */
        )
      ])
    ]);
  }
  const PagesIndexIndex = /* @__PURE__ */ _export_sfc(_sfc_main$1, [["render", _sfc_render], ["__file", "/Users/tiankundong/userTian/saomademo/pages/index/index.vue"]]);
  __definePage("pages/scan-host/scan-host", PagesScanHostScanHost);
  __definePage("pages/index/index", PagesIndexIndex);
  const _sfc_main = {
    onLaunch: function() {
      formatAppLog("log", "at App.vue:4", "App Launch");
    },
    onShow: function() {
      formatAppLog("log", "at App.vue:7", "App Show");
    },
    onHide: function() {
      formatAppLog("log", "at App.vue:10", "App Hide");
    }
  };
  const App = /* @__PURE__ */ _export_sfc(_sfc_main, [["__file", "/Users/tiankundong/userTian/saomademo/App.vue"]]);
  function createApp() {
    const app = vue.createVueApp(App);
    return {
      app
    };
  }
  const { app: __app__, Vuex: __Vuex__, Pinia: __Pinia__ } = createApp();
  uni.Vuex = __Vuex__;
  uni.Pinia = __Pinia__;
  __app__.provide("__globalStyles", __uniConfig.styles);
  __app__._component.mpType = "app";
  __app__._component.render = () => {
  };
  __app__.mount("#app");
})(Vue);
