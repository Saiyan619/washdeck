import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage, useApi } from '@/lib/api';
import type { OrderDetails } from '@/lib/order';
import { ErrorAlert } from './ErrorAlert';
import { StarInput, Stars } from './Rating';

type Props = { order: OrderDetails; isShop: boolean; onReviewed: () => Promise<void> };

// Shows the review of a completed order, or lets the customer write it.
export function ReviewCard({ order, isShop, onReviewed }: Props) {
  if (order.review) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{isShop ? "Customer's review" : 'Your review'}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Stars rating={order.review.rating} />
          {order.review.comment && (
            <p className="whitespace-pre-wrap">{order.review.comment}</p>
          )}
        </CardContent>
      </Card>
    );
  }
  return isShop ? null : <ReviewForm order={order} onReviewed={onReviewed} />;
}

function ReviewForm({ order, onReviewed }: Pick<Props, 'order' | 'onReviewed'>) {
  const api = useApi();
  // 0 until a star is chosen.
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      await api(`/orders/${order.id}/review`, {
        method: 'POST',
        body: { rating, comment: comment.trim() || null },
      });
      await onReviewed();
    } catch (err) {
      setError(errorMessage(err));
    }
    setSending(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>How was {order.shop.name}?</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={send} className="space-y-4">
          <StarInput value={rating} onChange={setRating} />
          <div className="space-y-2">
            <Label htmlFor="comment">
              Comment <span className="font-normal text-muted-foreground">Optional</span>
            </Label>
            <Textarea
              id="comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={1000}
              aria-describedby="comment-hint"
            />
            <p id="comment-hint" className="text-sm text-muted-foreground">
              Only the shop sees your comment. Your rating counts towards its public average. You can't change your
              review later.
            </p>
          </div>
          <ErrorAlert message={error} />
          <Button type="submit" disabled={sending || rating === 0}>
            {sending ? 'Sending…' : 'Send review'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
