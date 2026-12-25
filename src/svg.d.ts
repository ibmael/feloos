import 'react-native-svg';

// Phosphor's icon files pass a web-only `className` that react-native-svg does not type.
declare module 'react-native-svg' {
  interface SvgProps {
    className?: string;
  }
}
