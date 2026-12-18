import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  ImageSourcePropType,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { LOANS_ENABLED } from '@/constants';
import { useSignupFlowVersion } from '@/hooks/use-signup-flow-version';
import { signupEntryRoute } from '@/utils/signup-entry';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SLIDE_DURATION = 3000;
const PRIMARY_COLOR = '#F9B700';
const PRIMARY_TEXT = '#032252';
const BG_COLOR = '#FEF9EC';

interface Slide {
  id: string;
  image: ImageSourcePropType;
  title: string;
  description: string;
}

const ALL_SLIDES: Slide[] = [
  {
    id: '1',
    image: require('../../assets/images/new/new1.png'),
    title: 'Instant Transfers',
    description: LOANS_ENABLED
      ? 'Open your account in minutes, access instant loans, transfer money securely.'
      : 'Open your account in minutes, pay bills and transfer money securely.',
  },
  {
    id: '2',
    image: require('../../assets/images/new/new2.png'),
    title: 'Secure & Protected',
    description:
      'Your data and money are protected with advanced security and real-time monitoring.',
  },
  {
    id: 'loans',
    image: require('../../assets/images/new/new3.png'),
    title: 'Get Quick Loans',
    description:
      'Apply in minutes, get fast approval, and receive funds directly to your wallet.',
  },
  {
    id: '4',
    image: require('../../assets/images/new/new4.png'),
    title: 'Airtime & Data Topup',
    description:
      'Verify your identity, get your account instantly, and enjoy seamless transfers.',
  },
];

const SLIDES = LOANS_ENABLED
  ? ALL_SLIDES
  : ALL_SLIDES.filter((slide) => slide.id !== 'loans');

const EXTENDED_SLIDES: Slide[] = [...SLIDES, { ...SLIDES[0], id: '1-clone' }];

export default function WelcomeScreen(): React.JSX.Element {
  const flatListRef = useRef<FlatList<Slide>>(null);
  const activeIndexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const textOpacity = useRef(new Animated.Value(1)).current;
  const { version: signupFlowVersion, isPending: signupVersionPending } =
    useSignupFlowVersion();

  const goToSlide = useCallback(
    (nextIndex: number) => {
      Animated.timing(textOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        // Map to real slide index for text/dots
        const displayIndex = nextIndex >= SLIDES.length ? 0 : nextIndex;
        activeIndexRef.current = displayIndex;
        setActiveIndex(displayIndex);
        flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });

        // If we scrolled to the clone, silently reset to real slide 0
        if (nextIndex >= SLIDES.length) {
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({ index: 0, animated: false });
          }, 400);
        }

        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }).start();
      });
    },
    [textOpacity],
  );

  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => {
        const nextIndex = activeIndexRef.current + 1;
        // Cap at clone index to prevent out-of-bounds
        if (nextIndex <= SLIDES.length) {
          goToSlide(nextIndex);
        }
      }, SLIDE_DURATION);
      return () => clearInterval(timer);
    }, [goToSlide]),
  );

  // The backend decides which sign-up flow runs. Whichever version is picked
  // here holds for the whole run — a flag flip mid-flow does not move someone
  // between the two.
  const handleCreateAccount = useCallback(() => {
    router.push(signupEntryRoute(signupFlowVersion) as never);
  }, [signupFlowVersion]);

  const handleSignIn = useCallback(() => {
    router.push('/(sign-in)/sign-in');
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      {Platform.OS === 'android' && <StatusBar style="dark" />}

      <FlatList
        ref={flatListRef}
        data={EXTENDED_SLIDES}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <Image
              source={item.image}
              style={styles.slideImage}
              resizeMode="cover"
            />
          </View>
        )}
        style={styles.flatList}
      />

      {/* collapsable={false}: Fabric flattens this view, and the opacity fade re-parents its children mid-navigation, crashing Android. */}
      <Animated.View
        collapsable={false}
        style={[styles.textContainer, { opacity: textOpacity }]}
      >
        <Text style={styles.title}>{SLIDES[activeIndex].title}</Text>
        <Text style={styles.description}>{SLIDES[activeIndex].description}</Text>
      </Animated.View>

      <View style={styles.dotsContainer}>
        {SLIDES.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === activeIndex ? styles.activeDot : styles.inactiveDot]}
          />
        ))}
      </View>

      <View style={styles.spacer} />

      <View style={styles.buttonsContainer}>
        <TouchableOpacity
          style={[styles.primaryButton, signupVersionPending && styles.disabledButton]}
          onPress={handleCreateAccount}
          disabled={signupVersionPending}
          activeOpacity={0.8}
        >
          {signupVersionPending ? (
            <ActivityIndicator color="#9CA3AF" />
          ) : (
            <Text style={styles.primaryButtonText}>Create account</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleSignIn}
          activeOpacity={0.7}
        >
          <Text style={styles.secondaryButtonText}>Sign In</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG_COLOR,
  },
  flatList: {
    flexGrow: 0,
    height: SCREEN_HEIGHT * 0.55,
    marginTop: 24,
  },
  slide: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.55,
    alignItems: 'center',
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  // `cover` at full screen width so the artwork runs edge to edge — `contain`
  // would letterbox it and leave cream gutters down both sides. The overflow
  // is vertical and lands in the illustrations' own transparent margin.
  slideImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.55,
  },
  textContainer: {
    paddingHorizontal: 32,
    alignItems: 'center',
    marginTop: 20,
  },
  // Navy, not PRIMARY — yellow is a fill colour; yellow text on cream is unreadable.
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: PRIMARY_TEXT,
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 14,
    color: '#000000',
    textAlign: 'center',
    lineHeight: 22,
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  activeDot: {
    width: 24,
    backgroundColor: PRIMARY_TEXT,
  },
  inactiveDot: {
    width: 8,
    backgroundColor: 'rgba(3, 34, 82, 0.25)',
  },
  spacer: {
    flex: 1,
  },
  buttonsContainer: {
    width: '100%',
    paddingHorizontal: 24,
    paddingBottom: 16,
    gap: 8,
  },
  primaryButton: {
    backgroundColor: PRIMARY_COLOR,
    borderRadius: 50,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: PRIMARY_TEXT,
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#E5E7EB',
  },
  secondaryButton: {
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#E7E5F4',
    borderRadius: 50,
  },
  secondaryButtonText: {
    color: PRIMARY_TEXT,
    fontSize: 16,
    fontWeight: '500',
  },
});
