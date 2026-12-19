import React, { useRef, useEffect, useState } from 'react'
import { View, Text, StyleSheet, AppState, ImageBackground } from 'react-native'
import { VideoView, useVideoPlayer } from 'expo-video'
import { useTranslation } from 'react-i18next'
import { captureException } from '../../../utils/crashReporter'

class VideoPlaybackBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    captureException(error, {
      feature: 'discovery-video-banner',
      componentStack: info?.componentStack
    })
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

function VideoFallback({ message, style }) {
  return (
    <View style={[styles.container, style, styles.fallback]}>
      <Text style={styles.fallbackText}>{message}</Text>
    </View>
  )
}

function ActiveVideoBanner({ source, onPlaybackError, onFirstFrameReady, ...props }) {
  const appState = useRef(AppState.currentState)
  const shouldPlay = Boolean(props?.shouldPlay)

  const player = useVideoPlayer(source, (videoPlayer) => {
    videoPlayer.loop = true
    videoPlayer.muted = true
    if (AppState.currentState === 'active' && shouldPlay) {
      videoPlayer.play()
    }
  })

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      try {
        if (nextAppState === 'active' && shouldPlay) {
          player.play()
        } else {
          player.pause()
        }
      } catch (e) {
        // Ignore playback calls if native player was released
      }
      appState.current = nextAppState
    })

    return () => subscription?.remove()
  }, [player, shouldPlay])

  useEffect(() => {
    try {
      if (AppState.currentState !== 'active') {
        player.pause()
        return
      }

      if (shouldPlay) {
        player.play()
        return
      }

      player.pause()
    } catch (e) {
      // Ignore playback calls if native player was released
    }
  }, [player, shouldPlay])

  useEffect(() => {
    const subscription = player.addListener('statusChange', (status) => {
      if (status?.error) {
        const error =
          status.error instanceof Error
            ? status.error
            : new Error(status.error?.message || 'Video playback failed')
        captureException(error, {
          feature: 'discovery-video-banner'
        })
        onPlaybackError(true)
      }
    })

    return () => {
      subscription?.remove()
    }
  }, [onPlaybackError, player])

  return (
    <View style={[styles.container, props?.style]}>
      {props?.posterUri
        ? (
        <ImageBackground
          source={{ uri: props.posterUri }}
          style={styles.video}
          resizeMode='cover'
        />
          )
        : null}
      <VideoView
        style={[styles.video, !shouldPlay && styles.inactiveVideo]}
        player={player}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
        nativeControls={false}
        contentFit='cover'
        onFirstFrameRender={() => {
          onFirstFrameReady?.()
          props?.onFirstFrameRender?.()
        }}
      />
      {props?.children}
    </View>
  )
}

export default function VideoBanner(props) {
  const { t } = useTranslation()
  const [playbackFailed, setPlaybackFailed] = useState(false)
  const [hasFirstFrame, setHasFirstFrame] = useState(false)
  const source =
    typeof props?.source === 'number'
      ? props.source
      : typeof props?.source === 'string'
        ? props.source
        : props?.source?.uri || ''
  const sourceKey = String(source)
  const fallback = (
    <VideoFallback
      message={t('videoPlaybackUnavailable')}
      style={props?.style}
    />
  )

  useEffect(() => {
    setPlaybackFailed(false)
    setHasFirstFrame(false)
  }, [sourceKey])

  if (!source || playbackFailed) return fallback

  return (
    <VideoPlaybackBoundary key={sourceKey} fallback={fallback}>
      <ActiveVideoBanner
        {...props}
        source={source}
        onPlaybackError={setPlaybackFailed}
        onFirstFrameReady={() => setHasFirstFrame(true)}
        posterUri={!hasFirstFrame ? props?.posterUri : null}
      />
    </VideoPlaybackBoundary>
  )
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 8
  },
  video: {
    position: 'absolute',
    width: '100%',
    height: '100%'
  },
  inactiveVideo: {
    opacity: 1
  },
  fallback: {
    backgroundColor: '#1F2937'
  },
  fallbackText: {
    color: '#FFF',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600'
  }
})
