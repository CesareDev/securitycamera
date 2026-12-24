import { createContext, useContext, useState, type ReactNode } from 'react'
import { Pressable, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import tokens from '../../design-system/tokens.json'

export type Theme = keyof typeof tokens.themes
export const Palette = createContext(tokens.themes[tokens.defaultTheme as Theme])
export const { font, icon, layout, radius, target } = tokens
export const [, sm, md, inset, lg] = tokens.space
export const noLigatures: TextStyle['fontVariant'] = [
  'no-common-ligatures', 'no-discretionary-ligatures', 'no-contextual',
]

export function Label({ children, role = 'body', style }: {
  children: ReactNode
  role?: keyof typeof font.styles
  style?: StyleProp<TextStyle>
}) {
  const palette = useContext(Palette)
  const type = font.styles[role]
  return <Text style={[{
    color: palette.text, fontFamily: 'Cascadia', fontVariant: noLigatures,
    fontWeight: type.weight === 600 ? '600' : '400',
    fontSize: type.size, lineHeight: type.line,
  }, style]}>{children}</Text>
}

export function Button({ label, onPress, disabled = false, primary = false, glyph, iconOnly, style }: {
  label: string
  onPress: () => void
  disabled?: boolean
  primary?: boolean
  glyph?: (color: string) => ReactNode
  iconOnly?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const palette = useContext(Palette)
  const [focused, setFocused] = useState(false)
  const foreground = primary ? palette.onAction : palette.text
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    onFocus={() => setFocused(true)}
    onBlur={() => setFocused(false)}
    style={({ pressed }) => [{
      minHeight: target, minWidth: target, borderRadius: radius.control,
      borderWidth: 2, borderColor: focused ? palette.focus : primary ? palette.action : palette.outline,
      backgroundColor: primary ? palette.action : pressed ? palette.hover : palette.surface,
      opacity: disabled ? 0.6 : primary && pressed ? 0.85 : 1,
      paddingHorizontal: iconOnly ? sm : md, paddingVertical: sm,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sm,
    }, style]}>
    {glyph?.(foreground)}
    {!iconOnly && <Label role="control" style={{ color: foreground, flexShrink: 1 }}>{label}</Label>}
  </Pressable>
}
