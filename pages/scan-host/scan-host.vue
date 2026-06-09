<script>
export default {
  data() {
    return {
      h5Url: 'http://192.168.101.72:5500/pages/scan-h5/scan-h5.html',
      isScanning: false,
      currentScanSource: null
    }
  },
  onLoad(options) {
    if (options && options.url) {
      this.h5Url = decodeURIComponent(options.url)
    }
    console.log('【扫码通信】H5 地址:', this.h5Url)
  },
  onBackPress(options) {
    console.log('【扫码通信】onBackPress:', options)

    if (options.from === 'navigateBack') {
      return false
    }

    // #ifdef APP-PLUS
    const wv = this.getChildWebview()
    if (wv) {
      wv.canBack(e => {
        if (e.canBack) {
          wv.back()
        } else {
          uni.navigateBack()
        }
      })
      return true
    }
    // #endif

    return false
  },
  methods: {
    onMessage(data) {
      console.log('====== 接收到 H5 消息 ======')
      console.log('完整消息数据:', JSON.stringify(data))

      try {
        const msg = this.normalizeMessage(data)
        console.log('解析到的消息:', msg)

        if (!msg) {
          return
        }

        // 兼容 menhu-app 原有协议：{ scancode: true }
        if (msg.scancode) {
          this.currentScanSource = msg.source || 'legacy'
          this.scancode()
          return
        }

        // 新协议：H5 自带 source，App 只提供扫码能力，结果原样回传给当前 webview。
        if (msg.action === 'scanQrCode') {
          console.log('【扫码通信】接收到 H5 扫码请求, 来源 source:', msg.source)
          this.currentScanSource = msg.source || 'legacy'
          this.scancode()
          return
        }

        console.log('【扫码通信】非扫码消息，保持透传/忽略:', msg)
      } catch (e) {
        console.log('解析消息失败:', e)
      }
    },

    normalizeMessage(eventData) {
      const list = eventData && eventData.detail && eventData.detail.data
      let msg = Array.isArray(list) ? list[0] : list

      if (typeof msg === 'string') {
        try {
          msg = JSON.parse(msg)
        } catch (e) {
          msg = { action: msg }
        }
      }

      if (msg && msg.data && typeof msg.data === 'object') {
        return msg.data
      }

      return msg || null
    },

    async scancode() {
      console.log('====== 进入 scancode 方法 ======')

      if (this.isScanning) {
        console.log('【扫码通信】已有扫码进行中，忽略重复请求')
        return
      }

      this.isScanning = true

      // #ifdef APP-PLUS
      const platform = uni.getSystemInfoSync().platform
      console.log('当前设备平台:', platform)

      if (platform === 'android') {
        plus.android.requestPermissions(
          ['android.permission.CAMERA'],
          result => {
            if (result.granted && result.granted.length > 0) {
              this.saomaapi()
            } else {
              this.isScanning = false
              this.sendResultToH5({
                status: 'fail',
                msg: '未获得相机权限'
              })
              this.currentScanSource = null
              uni.showModal({
                title: '提示',
                content: '应用未获得相机权限点击确定按钮前往设置中开启！',
                showCancel: false,
                confirmText: '确定',
                success: function (res) {
                  if (res.confirm) {
                    plus.runtime.openURL('app-settings:')
                  }
                }
              })
            }
          },
          error => {
            this.isScanning = false
            console.error('权限请求失败', error)
            this.sendResultToH5({
              status: 'fail',
              msg: '相机权限请求失败'
            })
            this.currentScanSource = null
          }
        )
      } else if (platform === 'ios') {
        this.saomaapi()
      } else {
        this.saomaapi()
      }
      // #endif

      // #ifndef APP-PLUS
      this.isScanning = false
      uni.showToast({ title: '请在 App 环境测试扫码', icon: 'none' })
      // #endif
    },

    saomaapi() {
      console.log('====== 进入 saomaapi 方法，准备调用 uni.scanCode ======')

      uni.scanCode({
        scanType: ['qrCode', 'barCode'],
        success: res => {
          console.log('====== uni.scanCode 扫码成功 ======')
          console.log('扫码结果整体:', res)
          console.log('条码类型：' + res.scanType)
          console.log('条码内容：' + res.result)

          this.sendResultToH5({
            status: 'success',
            scanResult: res.result,
            scanType: res.scanType
          })
        },
        fail: error => {
          console.error('扫码失败:', error)
          this.sendResultToH5({
            status: 'fail',
            msg: error && error.errMsg ? error.errMsg : '扫码失败'
          })
        },
        complete: () => {
          this.isScanning = false
          this.currentScanSource = null
        }
      })
    },

    getChildWebview() {
      // #ifdef APP-PLUS
      const currentWebview = this.$scope && this.$scope.$getAppWebview
        ? this.$scope.$getAppWebview()
        : null
      const children = currentWebview ? currentWebview.children() : []

      console.log('当前 Webview 子窗口数量:', children.length)
      return children.length > 0 ? children[0] : null
      // #endif

      // #ifndef APP-PLUS
      return null
      // #endif
    },

    sendResultToH5(payload) {
      console.log('====== 准备回传结果给 H5 ======')
      console.log('原始结果:', payload)
      console.log('来源标识:', this.currentScanSource)

      // #ifdef APP-PLUS
      const wv = this.getChildWebview()
      if (!wv) {
        console.warn('【扫码通信】警告：未能找到目标 webview 实例，回传失败！')
        return
      }

      const resultData = {
        action: 'scanQrCodeResult',
        status: payload.status,
        scanResult: payload.scanResult || '',
        scanType: payload.scanType || '',
        msg: payload.msg || '',
        source: this.currentScanSource || 'legacy'
      }

      const jsCode = `window.onAppScanQrCodeResult(${JSON.stringify(resultData)})`
      console.log('【扫码通信】回传数据包:', JSON.stringify(resultData))
      console.log('即将执行的 JS 代码:', jsCode)

      wv.evalJS(jsCode)
      console.log('====== JS 代码执行指令已发送 ======')
      // #endif
    }
  }
}
</script>

<template>
  <view class="container">
    <!-- #ifdef APP-PLUS -->
    <web-view
      :src="h5Url"
      style="softinput-mode: adjustResize;"
      @message="onMessage"
    ></web-view>
    <!-- #endif -->

    <!-- #ifndef APP-PLUS -->
    <view class="tip">
      <text>请在 App 环境下运行此页面以测试原生扫码</text>
    </view>
    <!-- #endif -->
  </view>
</template>

<style scoped>
.container { flex: 1; }
.tip { 
  flex: 1; 
  display: flex; 
  justify-content: center; 
  align-items: center; 
  color: #999;
}
</style>
