export interface LocalCommandResult {
  handled: boolean
  answer?: string
  action?: 'clear'
}

type Token = { type: 'number'; value: number } | { type: 'operator'; value: string } | { type: 'left' | 'right' }

class ExpressionParser {
  private tokens: Token[]
  private cursor = 0

  constructor(expression: string) {
    this.tokens = this.tokenize(expression)
  }

  parse(): number {
    if (this.tokens.length === 0) throw new Error('Enter a calculation after /calc.')
    const result = this.parseExpression()
    if (this.cursor !== this.tokens.length) throw new Error('I could not understand that expression.')
    if (!Number.isFinite(result)) throw new Error('That calculation does not produce a finite number.')
    return result
  }

  private tokenize(expression: string): Token[] {
    const tokens: Token[] = []
    let index = 0
    while (index < expression.length) {
      const char = expression[index]
      if (/\s/.test(char)) { index++; continue }
      if (/[0-9.]/.test(char)) {
        const match = expression.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i)
        if (!match) throw new Error('Invalid number in calculation.')
        const value = Number(match[0])
        if (!Number.isFinite(value)) throw new Error('That number is too large.')
        tokens.push({ type: 'number', value })
        index += match[0].length
        continue
      }
      if ('+-*/%^'.includes(char)) { tokens.push({ type: 'operator', value: char }); index++; continue }
      if (char === '(') { tokens.push({ type: 'left' }); index++; continue }
      if (char === ')') { tokens.push({ type: 'right' }); index++; continue }
      throw new Error(`Unsupported character: ${char}`)
    }
    return tokens
  }

  private peek(): Token | undefined { return this.tokens[this.cursor] }
  private take(): Token | undefined { return this.tokens[this.cursor++] }

  private parseExpression(): number {
    let value = this.parseTerm()
    while (this.peek()?.type === 'operator' && ['+', '-'].includes((this.peek() as Extract<Token, { type: 'operator' }>).value)) {
      const operator = (this.take() as Extract<Token, { type: 'operator' }>).value
      const right = this.parseTerm()
      value = operator === '+' ? value + right : value - right
    }
    return value
  }

  private parseTerm(): number {
    let value = this.parseUnary()
    while (this.peek()?.type === 'operator' && ['*', '/', '%'].includes((this.peek() as Extract<Token, { type: 'operator' }>).value)) {
      const operator = (this.take() as Extract<Token, { type: 'operator' }>).value
      const right = this.parseUnary()
      if ((operator === '/' || operator === '%') && right === 0) throw new Error('Division by zero is undefined.')
      value = operator === '*' ? value * right : operator === '/' ? value / right : value % right
    }
    return value
  }

  private parseUnary(): number {
    const token = this.peek()
    if (token?.type === 'operator' && (token.value === '+' || token.value === '-')) {
      this.take()
      const value = this.parseUnary()
      return token.value === '-' ? -value : value
    }
    return this.parsePower()
  }

  private parsePower(): number {
    const value = this.parsePrimary()
    if (this.peek()?.type === 'operator' && (this.peek() as Extract<Token, { type: 'operator' }>).value === '^') {
      this.take()
      return value ** this.parseUnary()
    }
    return value
  }

  private parsePrimary(): number {
    const token = this.take()
    if (!token) throw new Error('The expression ends too early.')
    if (token.type === 'number') return token.value
    if (token.type === 'left') {
      const value = this.parseExpression()
      if (this.take()?.type !== 'right') throw new Error('A closing parenthesis is missing.')
      return value
    }
    throw new Error('A number or parenthesised expression was expected.')
  }
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 10 }).format(value)
}

function calculate(input: string): string {
  const expression = input
    .replace(/\b(times|multiplied by)\b/gi, '*')
    .replace(/\b(divided by|over)\b/gi, '/')
    .replace(/\b(plus|added to)\b/gi, '+')
    .replace(/\b(minus|subtract)\b/gi, '-')
    .replace(/\b(to the power of|power)\b/gi, '^')
    .replace(/\bmodulo\b/gi, '%')
    .replace(/[×·]/g, '*')
    .replace(/[÷]/g, '/')
  return formatNumber(new ExpressionParser(expression).parse())
}

export function runLocalCommand(rawInput: string): LocalCommandResult {
  const input = rawInput.trim()
  const normalized = input.toLowerCase().replace(/[?.!]+$/, '')

  if (['/help', 'help', 'what can you do'].includes(normalized)) {
    return {
      handled: true,
      answer: [
        'Here are the local commands I can handle without an AI provider:',
        '• /help — show this guide',
        '• /time — show the current local time',
        '• /date — show today’s date',
        '• /calc 125 * (8 + 2) — calculate an expression',
        '',
        'For general questions and conversation, select a provider in Settings.'
      ].join('\n')
    }
  }

  if (normalized === '/time' || /^(what time is it|tell me the time|current time)$/.test(normalized)) {
    return { handled: true, answer: `The current local time is ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(new Date())}.` }
  }

  if (normalized === '/date' || /^(what is the date|what's the date|today's date|what day is it)$/.test(normalized)) {
    return { handled: true, answer: `Today is ${new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date())}.` }
  }

  const explicitCalculation = input.match(/^\/(?:calc|calculate)\s+(.+)$/i)
  const naturalCalculation = input.match(/^(?:calculate|what is|what's)\s+(.+)$/i)
  const calculation = explicitCalculation
    || (naturalCalculation && isArithmeticPhrase(naturalCalculation[1]) ? naturalCalculation : null)
  if (calculation) {
    try {
      return { handled: true, answer: `The result is **${calculate(calculation[1])}**.` }
    } catch (error) {
      return { handled: true, answer: error instanceof Error ? error.message : 'I could not calculate that expression.' }
    }
  }

  return { handled: false }
}

function isArithmeticPhrase(input: string): boolean {
  const withoutMathWords = input
    .toLowerCase()
    .replace(/\b(?:multiplied\s+by|divided\s+by|added\s+to|to\s+the\s+power\s+of|times|over|plus|minus|subtract|power|modulo)\b/g, '')

  return /\d/.test(input) && /^[\d\s.+\-*/%^()e×÷·]*$/i.test(withoutMathWords)
}
